import type { Request } from "express";

/** Reads a validated route parameter as one string value. */
export function routeParam(req: Request, name: string): string {
  const value = req.params[name];
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}
