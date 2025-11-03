import pino from "pino";
import * as pinoHttpNS from "pino-http";
import type { Request, Response } from "express";

import { randomUUID } from "crypto";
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
const isProd = process.env.NODE_ENV === "production";

export const logger = pino({
  level: process.env.LOG_LEVEL ?? (isProd ? "info" : "debug"),
  redact: {
    paths: [
      // common sensitive fields
      "req.headers.authorization",
      "req.headers.cookie",
      "password",
      "credentials.*",
      "token",
      "refreshToken",
    ],
    remove: true,
  },
  //   ...(isProd
  //     ? {}
  //     : {
  //         transport: {
  //           target: "pino-pretty",
  //           options: {
  //             translateTime: "SYS:standard",
  //             ignore: "pid,hostname",
  //           },
  //         },
  //       }),
});

const pinoHttp = (pinoHttpNS as any).default ?? pinoHttpNS;

export const pinoHTTP = pinoHttp({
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
    ip: (req.headers["x-forwarded-for"] as string) ?? req.socket.remoteAddress,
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
});
