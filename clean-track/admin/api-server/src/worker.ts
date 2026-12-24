import { httpServerHandler } from "cloudflare:node";
import app from "./app.js";

app.listen(3000);
const expressHandler = httpServerHandler({ port: 3000 });

export default {
  fetch(request: Request, env: Env, ctx: ExecutionContext) {
    return expressHandler.fetch(request, env, ctx);
  },
};
