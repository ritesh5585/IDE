import express from "express";
import morgan from "morgan";
import { createProxyMiddleware } from "http-proxy-middleware";

const app = express();

app.use(morgan("dev"));

app.get("/api/status/healthz", (_req, res) => {
  res
    .status(200)
    .json({ status: "healthy", timestamp: new Date().toISOString() });
});

app.get("/api/status/readyz", (_req, res) => {
  res.status(200).json({ status: "ready" });
});

export const previewProxy = createProxyMiddleware({
  target: "http://localhost",
  changeOrigin: true,
  ws: true,
  router: (req) => {
    const sandboxId = (req.headers.host ?? "").split(".")[0];
    return `http://sandbox-service-${sandboxId}:80`;
  },
});

app.use(previewProxy);

export default app;
