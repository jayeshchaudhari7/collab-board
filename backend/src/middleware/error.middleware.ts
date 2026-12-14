import type { ErrorRequestHandler } from "express";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import multer from "multer";
import type { ApiError } from "../types/api.js";
import { AppError } from "../utils/AppError.js";
import { env } from "../config/env.js";

/** Serializes application and infrastructure errors using the standard API envelope. */
export const errorMiddleware: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  let statusCode = 500;
  let message = "Internal server error";
  let errors: ApiError["errors"] = [];

  if (error instanceof AppError) {
    statusCode = error.statusCode;
    message = error.message;
    errors = error.errors;
  } else if (isDuplicateKeyError(error)) {
    statusCode = 409;
    message = "A record with this value already exists";
    const field = Object.keys(error.keyValue ?? {})[0] ?? "value";
    errors = [{ field, message: `${field} is already in use` }];
  } else if (error instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = "Invalid request value";
    errors = [{ field: error.path, message: "Invalid value" }];
  } else if (error instanceof jwt.JsonWebTokenError || error instanceof jwt.TokenExpiredError) {
    statusCode = 401;
    message = "Invalid credentials";
  } else if (error instanceof multer.MulterError) {
    statusCode = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    message = error.code === "LIMIT_FILE_SIZE" ? "Avatar image must be 5 MB or smaller" : "Invalid avatar upload";
    errors = [{ field: "avatar", message }];
  }

  if (statusCode === 500) {
    console.error("Unhandled request error:", {
      name: error instanceof Error ? error.name : "UnknownError",
      method: _req.method,
      path: _req.path,
    });
  }
  const body: ApiError = {
    success: false,
    message,
    errors,
    ...(env.nodeEnv !== "production" && error instanceof Error ? { stack: error.stack } : {}),
  };
  res.status(statusCode).json(body);
};

function isDuplicateKeyError(error: unknown): error is { code: 11000; keyValue?: Record<string, unknown> } {
  return typeof error === "object" && error !== null && "code" in error && error.code === 11000;
}
