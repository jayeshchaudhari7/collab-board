import type { RequestHandler } from "express";
import { validationResult } from "express-validator";
import { AppError } from "../utils/AppError.js";

/** Converts express-validator failures into the shared field-error envelope. */
export const validate: RequestHandler = (req, _res, next) => {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    const errors = result.array().map((error) => ({
      field: "path" in error ? error.path : "request",
      message: error.msg,
    }));
    return next(new AppError(422, "Validation failed", errors));
  }
  return next();
};
