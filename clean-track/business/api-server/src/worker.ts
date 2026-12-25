import { httpServerHandler } from "cloudflare:node";
import { pool } from "@workspace/db";
import app from "./app";

interface WorkerEnvironment {
  HYPERDRIVE?: {
    connectionString: string;
  };
}

const PORT = 3000;
let expressHandler: ReturnType<typeof httpServerHandler> | undefined;
let bootstrapError: unknown;

try {
  const server = app.listen(PORT);
  server.on("error", (error) => {
    bootstrapError = error;
    console.error("[worker] Express server error", errorDetails(error));
  });
  expressHandler = httpServerHandler(server);
} catch (error) {
  bootstrapError = error;
  console.error("[worker] Bootstrap failed", errorDetails(error));
}

function errorDetails(error: unknown): Record<string, string> {
  if (error instanceof Error) {
    return {
      name: error.name,
      message: error.message,
      stack: error.stack ?? "",
    };
  }

  return {
    name: "UnknownError",
    message: String(error),
    stack: "",
  };
}

export default {
  async fetch(
    request: Request,
    env: WorkerEnvironment,
    ctx: ExecutionContext
  ): Promise<Response> {
    try {
      if (bootstrapError) {
        throw bootstrapError;
      }
      if (!expressHandler) {
        throw new Error("Worker HTTP handler was not initialized.");
      }
      if (!env.HYPERDRIVE?.connectionString) {
        throw new Error("HYPERDRIVE binding is required.");
      }

      process.env.DATABASE_URL = env.HYPERDRIVE.connectionString;
      delete process.env.EXTERNAL_DATABASE_URL;
      pool.options.connectionString = env.HYPERDRIVE.connectionString;

      return await expressHandler.fetch(request, env, ctx);
    } catch (error) {
      const details = errorDetails(error);
      console.error("[worker] Request failed", {
        method: request.method,
        url: request.url,
        ...details,
      });

      return Response.json(
        {
          error: "Worker request failed",
          request: {
            method: request.method,
            url: request.url,
          },
          details,
        },
        {
          status: 500,
          headers: {
            "Access-Control-Allow-Origin": "*",
          },
        }
      );
    }
  },
};
