import type { ApiFieldError } from "../types/api.js";

export class AppError extends Error {
  readonly statusCode: number;
  readonly errors: ApiFieldError[];
  readonly isOperational = true;

  constructor(statusCode: number, message: string, errors: ApiFieldError[] = []) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;
    this.errors = errors;
    Error.captureStackTrace(this, this.constructor);
  }
}
