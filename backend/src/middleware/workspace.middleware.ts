import type { RequestHandler } from "express";
import { findWorkspaceMember } from "../DAO/workspace.dao.js";
import { AppError } from "../utils/AppError.js";
import { routeParam } from "../utils/routeParam.js";

/** Loads a user's workspace membership and attaches its role to the request. */
export const requireWorkspaceMember: RequestHandler = async (req, _res, next) => {
  try {
    if (!req.user) throw new AppError(401, "Invalid credentials");
    const membership = await findWorkspaceMember(routeParam(req, "workspaceId"), req.user.id);
    if (!membership) throw new AppError(403, "Workspace access denied");
    req.workspaceRole = membership.role as "Admin" | "Member";
    next();
  } catch (error) {
    next(error);
  }
};

/** Restricts workspace operations to one or more membership roles. */
/** Requires one of the specified roles in the current workspace. */
export function requireWorkspaceRole(...roles: Array<"Admin" | "Member">): RequestHandler {
  return (req, _res, next) => {
    if (!req.workspaceRole || !roles.includes(req.workspaceRole)) {
      return next(new AppError(403, "You do not have permission to perform this action"));
    }
    next();
  };
}
