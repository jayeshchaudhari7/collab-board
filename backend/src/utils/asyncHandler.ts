import type { RequestHandler } from "express";

/** Wraps an Express handler and forwards rejected promises to centralized error middleware. */
export function asyncHandler(handler: RequestHandler): RequestHandler {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}
