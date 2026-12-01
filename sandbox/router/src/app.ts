import express, { RequestHandler } from "express";
import morgan from "morgan";
import { createProxyMiddleware } from "http-proxy-middleware";

const app = express();

app.use(morgan("dev"));

// Health Checks
app.get("/api/sandbox/healthz", (req, res) => {
  res.status(200).json({ status: "healthy", timestamp: new Date().toISOString() });
});

app.get("/api/sandbox/readyz", (req, res) => {
  res.status(200).json({ status: "ready" });
});

const proxies: Record<string, RequestHandler> = {};

function getProxy(sandboxId: string, target: string) {
  if (!proxies[sandboxId]) {
    proxies[sandboxId] = createProxyMiddleware({
      target,
      changeOrigin: true,
      ws: true,
    });
  }
  return proxies[sandboxId];
}

app.use((req, res, next) => {
  const host = req.headers.host || "";
  const sandboxId = host.split(".")[0];

  // Pehle check karo ki sandboxId hai ya nahi
  if (!sandboxId) {
    return res.status(400).json({ error: "Missing sandbox ID" });
  }

  const target = `http://sandbox-pod-${sandboxId}:3000`;

  console.log(`Proxying request to: ${target}`);

  const proxy = getProxy(sandboxId, target);
  return proxy(req, res, next); // <--- YE HAI SAHI TARIKA
});

export default app;