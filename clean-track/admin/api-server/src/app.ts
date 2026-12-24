import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import rateLimit from "express-rate-limit";
import { adminRouter } from "./routes/admin/index.js";
import { requestMetricsMiddleware } from "./lib/request-metrics.js";

const app = express();
const allowedOrigins = process.env.ADMIN_ALLOWED_ORIGINS
  ?.split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const adminLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 180,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many Admin API requests. Please slow down." },
});

app.set("trust proxy", 1);
app.use(compression());
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  contentSecurityPolicy: false,
}));
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins?.includes(origin)) {
      callback(null, true);
      return;
    }
    callback(null, false);
  },
  exposedHeaders: ["X-Request-ID"],
}));
app.use(express.json({ limit: "1mb" }));
app.use(requestMetricsMiddleware);

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "cleantrack-admin-api" });
});

app.use("/api/admin", adminLimiter, adminRouter);

app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error("[admin-api] Unhandled request error:", err.message);
  res.status(500).json({ error: "Admin API request failed" });
});

export default app;
