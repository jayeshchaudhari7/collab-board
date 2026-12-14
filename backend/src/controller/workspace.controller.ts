import { createHash, randomBytes } from "node:crypto";
import type { RequestHandler } from "express";
import { addWorkspaceMember, createWorkspace, deleteWorkspace, findWorkspaceById, findWorkspaceMember, listWorkspacesForUser, updateWorkspace } from "../DAO/workspace.dao.js";
import { createInvitation, deleteInvitation, findInvitationByTokenHash, listWorkspaceInvitations, markInvitationAccepted } from "../DAO/invitation.dao.js";
import { isEmailConfigured, sendWorkspaceInvitationEmail } from "../services/email.js";
import { AppError } from "../utils/AppError.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { routeParam } from "../utils/routeParam.js";

/** Lists workspaces available to the authenticated user. */
export const list: RequestHandler = asyncHandler(async (req, res) => {
  if (!req.user) throw new AppError(401, "Invalid credentials");
  sendSuccess(res, 200, "Workspaces loaded", { workspaces: await listWorkspacesForUser(req.user.id) });
});

/** Creates a workspace and makes the creator its administrator. */
export const create: RequestHandler = asyncHandler(async (req, res) => {
  if (!req.user) throw new AppError(401, "Invalid credentials");
  const workspace = await createWorkspace({ name: String(req.body.name), description: String(req.body.description ?? ""), userId: req.user.id });
  sendSuccess(res, 201, "Workspace created", { workspace });
});

/** Loads one workspace and its membership details. */
export const get: RequestHandler = asyncHandler(async (req, res) => {
  const workspaceId = routeParam(req, "workspaceId");
  const workspace = await findWorkspaceById(workspaceId);
  if (!workspace) throw new AppError(404, "Workspace not found");
  sendSuccess(res, 200, "Workspace loaded", { workspace });
});

/** Updates workspace metadata for administrators. */
export const update: RequestHandler = asyncHandler(async (req, res) => {
  const workspace = await updateWorkspace(routeParam(req, "workspaceId"), { name: req.body.name, description: req.body.description });
  if (!workspace) throw new AppError(404, "Workspace not found");
  sendSuccess(res, 200, "Workspace updated", { workspace });
});

/** Deletes a workspace for administrators. */
export const remove: RequestHandler = asyncHandler(async (req, res) => {
  const workspace = await deleteWorkspace(routeParam(req, "workspaceId"));
  if (!workspace) throw new AppError(404, "Workspace not found");
  sendSuccess(res, 200, "Workspace deleted", {});
});

/** Creates and emails a one-time invitation for a workspace. */
export const invite: RequestHandler = asyncHandler(async (req, res) => {
  if (!req.user) throw new AppError(401, "Invalid credentials");
  if (!isEmailConfigured()) throw new AppError(503, "Email delivery is not configured");
  const email = String(req.body.email).toLowerCase();
  const workspaceId = routeParam(req, "workspaceId");
  const workspace = await findWorkspaceById(workspaceId);
  if (!workspace) throw new AppError(404, "Workspace not found");
  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const invitation = await createInvitation({
    workspaceId,
    email,
    tokenHash,
    invitedBy: req.user.id,
    expiresAt,
  });
  try {
    await sendWorkspaceInvitationEmail(email, workspace.name, token);
  } catch (error) {
    await deleteInvitation(invitation._id.toString());
    throw error;
  }
  sendSuccess(res, 201, "Invitation sent", { email, expiresAt });
});

/** Lists outstanding workspace invitations for administrators. */
export const listInvitations: RequestHandler = asyncHandler(async (req, res) => {
  sendSuccess(res, 200, "Invitations loaded", { invitations: await listWorkspaceInvitations(routeParam(req, "workspaceId")) });
});

/** Adds the signed-in user to a workspace through a matching email invitation. */
export const acceptInvitation: RequestHandler = asyncHandler(async (req, res) => {
  if (!req.user) throw new AppError(401, "Invalid credentials");
  const tokenHash = createHash("sha256").update(String(req.body.token)).digest("hex");
  const invitation = await findInvitationByTokenHash(tokenHash);
  if (!invitation || invitation.email !== req.user.email.toLowerCase()) {
    throw new AppError(400, "Invitation is invalid or expired");
  }
  const workspaceId = invitation.workspaceId.toString();
  if (!(await findWorkspaceById(workspaceId))) throw new AppError(400, "Invitation is invalid or expired");
  const existing = await findWorkspaceMember(workspaceId, req.user.id);
  if (!existing) await addWorkspaceMember(workspaceId, req.user.id, "Member");
  await markInvitationAccepted(invitation._id.toString());
  sendSuccess(res, 200, "Invitation accepted", { workspaceId: invitation.workspaceId.toString() });
});
