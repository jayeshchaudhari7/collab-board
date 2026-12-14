import type { RequestHandler } from "express";
import { findUserById } from "../DAO/user.dao.js";
import { AppError } from "../utils/AppError.js";
import { toPublicUser } from "../types/user.js";
import { verifyAccessToken } from "../utils/jwt.js";

/** Authenticates a bearer access token and attaches its safe public user. */
export const authenticate: RequestHandler = async (req, _res, next) => {
  try {
    const authorization = req.header("authorization");
    if (!authorization?.startsWith("Bearer ")) throw new AppError(401, "Invalid credentials");
    const claims = verifyAccessToken(authorization.slice(7));
    const user = await findUserById(claims.id);
    if (!user || user.email !== claims.email) throw new AppError(401, "Invalid credentials");
    req.user = toPublicUser(user);
    next();
  } catch (error) {
    next(error);
  }
};

/** Ensures a user has the requested global role. */
/** Requires the authenticated user to hold one of the specified global roles. */
export function requireGlobalRole(...roles: Array<"Admin" | "Member">): RequestHandler {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) return next(new AppError(403, "You do not have permission to perform this action"));
    next();
  };
}
