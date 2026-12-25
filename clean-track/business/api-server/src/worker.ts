import { httpServerHandler } from "cloudflare:node";

interface WorkerEnvironment {
  HYPERDRIVE?: {
    connectionString: string;
  };
}

const PORT = 3000;
let expressHandlerPromise:
  | Promise<ReturnType<typeof httpServerHandler>>
  | undefined;

async function getExpressHandler(environment: WorkerEnvironment) {
  if (!environment.HYPERDRIVE?.connectionString) {
    throw new Error("HYPERDRIVE binding is required.");
  }

  process.env.DATABASE_URL = environment.HYPERDRIVE.connectionString;
  delete process.env.EXTERNAL_DATABASE_URL;

  expressHandlerPromise ??= (async () => {
    const { default: app } = await import("./app");
    const server = app.listen(PORT);
    return httpServerHandler(server);
  })();

  return expressHandlerPromise;
}

export default {
  async fetch(
    request: Request,
    env: WorkerEnvironment,
    ctx: ExecutionContext
  ): Promise<Response> {
    const handler = await getExpressHandler(env);
    return handler.fetch(request, env, ctx);
  },
};
