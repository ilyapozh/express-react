import type { Request, Response, NextFunction } from "express";

type AppError = Error & {
  status?: number;
  details?: unknown;
  expose?: boolean; // whether it's safe to show message
};

export function errorHandler(
  err: AppError,
  req: Request,
  res: Response,
  _next: NextFunction
) {
  // Map known error types → status
  const status =
    err.status ??
    (err.name === "ZodError"
      ? 422
      : err.name === "ValidationError"
      ? 400
      : err.name === "CastError"
      ? 400
      : 500);

  const body: any = {
    message: err.expose || status < 500 ? err.message : "Internal Server Error",
  };

  if (err.name === "ZodError") body.details = (err as any).issues;
  if (process.env.NODE_ENV !== "production" && status >= 500) {
    body.stack = err.stack;
  }

  res.status(status).json(body);
}
