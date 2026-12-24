import "./lib/load-env.js";
import app from "./app.js";

if (!process.env.GOOGLE_CLIENT_ID) {
  throw new Error("[admin-api] GOOGLE_CLIENT_ID is required.");
}

if (!process.env.JWT_SECRET) {
  throw new Error("[admin-api] JWT_SECRET is required.");
}

if (process.env.NODE_ENV === "production" && !process.env.ADMIN_ALLOWED_ORIGINS?.trim()) {
  throw new Error("[admin-api] ADMIN_ALLOWED_ORIGINS is required in production.");
}

if (process.env.NODE_ENV !== "production") {
  const port = Number(process.env.ADMIN_API_PORT || process.env.PORT || 3002);
  app.listen(port, "0.0.0.0", () => {
    console.log(`[admin-api] Listening on port ${port}`);
  });
}

export default app;
