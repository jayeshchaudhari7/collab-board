import type { RequestHandler } from "express";
import { AppError } from "../utils/AppError.js";

/** Forwards unknown routes to centralized error handling. */
export const notFound: RequestHandler = (_req, _res, next) => next(new AppError(404, "Route not found"));
