import { Types } from "mongoose";
import { WorkspaceModel } from "../models/workspace.model.js";

/** Creates a workspace with its creator as the first administrator. */
export async function createWorkspace(input: { name: string; description?: string; userId: string }) {
  return new WorkspaceModel({
    name: input.name,
    description: input.description ?? "",
    createdBy: new Types.ObjectId(input.userId),
    members: [{ userId: new Types.ObjectId(input.userId), role: "Admin" }],
  }).save();
}

/** Lists workspaces containing the given member. */
export async function listWorkspacesForUser(userId: string) {
  return WorkspaceModel.find({ "members.userId": new Types.ObjectId(userId) }).sort({ updatedAt: -1 }).lean().exec();
}

/** Finds a workspace by ID. */
export async function findWorkspaceById(workspaceId: string) {
  return WorkspaceModel.findById(workspaceId).lean().exec();
}

/** Finds a workspace membership and role. */
export async function findWorkspaceMember(workspaceId: string, userId: string) {
  const workspace = await WorkspaceModel.findOne(
    { _id: workspaceId, "members.userId": new Types.ObjectId(userId) },
    { "members.$": 1 },
  ).lean().exec();
  return workspace?.members[0] ?? null;
}

/** Adds a user to a workspace unless already a member. */
export async function addWorkspaceMember(workspaceId: string, userId: string, role: "Admin" | "Member" = "Member") {
  return WorkspaceModel.findOneAndUpdate(
    { _id: workspaceId, "members.userId": { $ne: new Types.ObjectId(userId) } },
    { $push: { members: { userId: new Types.ObjectId(userId), role } } },
    { new: true },
  ).lean().exec();
}

/** Updates workspace metadata. */
export async function updateWorkspace(workspaceId: string, patch: { name?: string; description?: string }) {
  return WorkspaceModel.findByIdAndUpdate(workspaceId, { $set: patch }, { new: true, runValidators: true }).lean().exec();
}

/** Deletes a workspace. */
export async function deleteWorkspace(workspaceId: string) {
  return WorkspaceModel.findByIdAndDelete(workspaceId).lean().exec();
}

/** Confirms whether the workspace exists and contains a member. */
export async function workspaceContainsUser(workspaceId: string, userId: string): Promise<boolean> {
  return Boolean(await WorkspaceModel.exists({ _id: workspaceId, "members.userId": new Types.ObjectId(userId) }));
}

/** Confirms every supplied user ID belongs to the workspace. */
export async function workspaceContainsUsers(workspaceId: string, userIds: string[]): Promise<boolean> {
  if (userIds.length === 0) return true;
  return Boolean(await WorkspaceModel.exists({
    _id: workspaceId,
    "members.userId": { $all: userIds.map((id) => new Types.ObjectId(id)) },
  }));
}
