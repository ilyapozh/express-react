import express from "express";
import type { Application, Request, Response, NextFunction } from "express";
import * as pinoHttpNS from "pino-http";

import { randomUUID } from "crypto";
import { logger } from "./middlewares/logger.js";

import { errorHandler } from "./middlewares/errorHandler.js";
import router from "./routes/user.js";

const pinoHttp = (pinoHttpNS as any).default ?? pinoHttpNS;

// ---- TypeScript augmentation for req.log / res.log ----
declare module "http" {
  interface IncomingMessage {
    log: import("pino").Logger;
    id: pinoHttpNS.ReqId;
  }
  interface ServerResponse {
    log: import("pino").Logger;
  }
}

const app = express();

// Example: trust proxy if behind a load balancer
app.set("trust proxy", true);

app.use(
  pinoHttp({
    logger,
    // Generate or reuse a request ID (also looks for common headers)
    genReqId: (req: Request, res: Response) => {
      const headerId =
        req.headers["x-request-id"] ||
        req.headers["x-correlation-id"] ||
        req.headers["x-amzn-trace-id"];
      const id =
        (Array.isArray(headerId) ? headerId[0] : headerId) || randomUUID();
      // Expose it for downstream services
      res.setHeader("x-request-id", id);
      // Make available on req for handlers/middleware
      (req as any).id = id;
      return id;
    },
    // Lower noise for common statuses
    customLogLevel: (req: Request, res: Response, err: Error) => {
      if (err || res.statusCode >= 500) return "error";
      if (res.statusCode >= 400) return "warn";
      return "info";
    },
    // Add useful fields to every log line for this request
    customProps: (req: Request) => ({
      requestId: (req as any).id,
      ip:
        (req.headers["x-forwarded-for"] as string) ?? req.socket.remoteAddress,
      userAgent: req.headers["user-agent"],
    }),
    // Don’t auto-log health checks, etc.
    autoLogging: {
      ignorePaths: ["/healthz", "/readyz"],
    },
    // Ensure req/res objects are serialized nicely
    serializers: {
      req(req: Request) {
        return {
          method: req.method,
          url: req.url,
          id: (req as any).id,
          // Keep headers minimal
          headers: {
            "user-agent": req.headers["user-agent"],
            "x-request-id": req.headers["x-request-id"],
          },
        };
      },
      res(res: Response) {
        return {
          statusCode: res.statusCode,
        };
      },
      err: pinoHttp.stdSerializers.err,
    },
  })
);

// Body parsing after logger so sizes can be measured if desired
app.use(express.json());

// Example routes
app.get("/healthz", (_req, res) => res.status(200).send("ok"));

app.get("/hello", (req, res) => {
  req.log.info({ msg: "Handling /hello" });
  res.json({ message: "Hello, world!", requestId: (req as any).id });
});

app.post("/echo", (req, res) => {
  req.log.debug({ body: req.body }, "Echoing body");
  res.json({ youPosted: req.body });
});

const PORT = Number(process.env.PORT ?? 3000);

app.listen(PORT, () => {
  logger.info({ port: PORT }, `HTTP server listening on :${PORT}`);
});

app.get("/", (req: Request, res: Response) => {
  res.send("Hello from Express with TypeScript!");
});

app.use(router);

app.use(errorHandler);
