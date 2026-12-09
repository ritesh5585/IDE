import express, {
  Request,
  Response,
  NextFunction,
  RequestHandler,
} from "express";
import morgan from "morgan";
import { createProxyMiddleware } from "http-proxy-middleware";
import http from "http";
import { createProxyServer } from "httpxy";
// import { refreshTTL } from "./config/redis.js";

const app = express();
app.use(morgan("combined"));

app.get("/api/status/healthz", (_req: Request, res: Response) => {
  res.status(200).json({ status: "ok" });
});

app.get("/api/status/readyz", (_req: Request, res: Response) => {
  res.status(200).json({ status: "ready" });
});

const proxies: Record<string, RequestHandler> = {};
const agentProxies: Record<string, RequestHandler> = {};

function getProxy(sandboxId: string) {
  const target = `http://sandbox-service-${sandboxId}`;
  if (!proxies[sandboxId]) {
    proxies[sandboxId] = createProxyMiddleware({
      target,
      changeOrigin: true,
    });
  }
  return proxies[sandboxId];
}

function getAgentProxy(sandboxId: string) {
  const target = `http://sandbox-service-${sandboxId}:3000`;
  if (!agentProxies[sandboxId]) {
    agentProxies[sandboxId] = createProxyMiddleware({
      target,
      changeOrigin: true,
    });
  }
  return agentProxies[sandboxId];
}

// Single httpxy proxy server for all WebSocket upgrades
const wsProxy = createProxyServer({ changeOrigin: true });
wsProxy.on("error", (err: Error, _req: unknown, socket: any) => {
  console.error("WS proxy error:", err.message);
  socket?.destroy();
});

app.use(async (req: Request, res: Response, next: NextFunction) => {
  const host = req.headers.host;
  if (!host) {
    res.status(400).json({ error: "Missing Host header" });
    return;
  }

  const [sandboxId, type] = host.split(".");

  if (!sandboxId) {
    res.status(400).json({ error: "Invalid host format" });
    return;
  }

  // await refreshTTL(sandboxId);

  if (type === "agent") {
    return getAgentProxy(sandboxId)(req, res, next);
  } else if (type === "preview") {
    return getProxy(sandboxId)(req, res, next);
  }

  // ← FIX: unknown subdomain → don't hang
  res.status(404).json({ error: "Unknown route" });
});

// Create the HTTP server explicitly
const server = http.createServer(app);

server.on("upgrade", (req: http.IncomingMessage, socket: any, head: Buffer) => {
  const host = req.headers.host;
  if (!host) {
    socket.destroy();
    return;
  }

  // Prevent EPIPE and connection-reset errors from crashing the process
  // during the active piped session (after ws() Promise has resolved)
  socket.on("error", () => socket.destroy());

  const [sandboxId, type] = host.split(".");

  console.log(
    `WS upgrade request: ${host}, sandboxId: ${sandboxId}, type: ${type}`,
  );

  if (!sandboxId) {
    socket.destroy();
    return;
  }

  if (type === "agent") {
    wsProxy
      .ws(
        req,
        socket,
        { target: `http://sandbox-service-${sandboxId}:3000` },
        head,
      )
      .catch(() => socket.destroy());
  } else if (type === "preview") {
    wsProxy
      .ws(req, socket, { target: `http://sandbox-service-${sandboxId}` }, head)
      .catch(() => socket.destroy());
  } else {
    socket.destroy();
  }
});

export default server;
