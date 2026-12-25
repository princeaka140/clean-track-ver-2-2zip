import { httpServerHandler } from "cloudflare:node";
import { pool } from "@workspace/db";
import app from "./app";

interface WorkerEnvironment {
  HYPERDRIVE?: {
    connectionString: string;
  };
}

const PORT = 3000;
const server = app.listen(PORT);
const expressHandler = httpServerHandler(server);

export default {
  async fetch(
    request: Request,
    env: WorkerEnvironment,
    ctx: ExecutionContext
  ): Promise<Response> {
    if (!env.HYPERDRIVE?.connectionString) {
      throw new Error("HYPERDRIVE binding is required.");
    }

    process.env.DATABASE_URL = env.HYPERDRIVE.connectionString;
    delete process.env.EXTERNAL_DATABASE_URL;
    pool.options.connectionString = env.HYPERDRIVE.connectionString;

    return expressHandler.fetch(request, env, ctx);
  },
};
