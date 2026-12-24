import "./lib/load-env.js";
import app from "./app.js";

const requiredEnvironmentVariables = ["DATABASE_URL", "JWT_SECRET", "BACKUP_SECRET"];
const missingEnvironmentVariables = requiredEnvironmentVariables.filter(
  (key) => !process.env[key]?.trim()
);

if (missingEnvironmentVariables.length > 0) {
  throw new Error(
    `Missing required environment variables: ${missingEnvironmentVariables.join(", ")}`
  );
}

if (process.env.NODE_ENV === "production" && !process.env.ALLOWED_ORIGINS?.trim()) {
  throw new Error("ALLOWED_ORIGINS is required in production.");
}

if (process.env.NODE_ENV !== "production") {
  const port = Number(process.env.PORT || 3001);
  app.listen(port, "0.0.0.0", () => {
    console.log(`[business-api] Listening on port ${port}`);
  });
}

export default app;
