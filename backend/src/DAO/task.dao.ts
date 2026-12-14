import { TaskModel } from "../models/task.model.js";

/** Lists workspace tasks with safe assignee projections. */
export async function listWorkspaceTasks(workspaceId: string) {
  return TaskModel.find({ workspaceId })
    .populate("assignees", "name email avatarUrl")
    .sort({ createdAt: -1 })
    .lean()
    .exec();
}

/** Lists workspace tasks after verifying both workspace and task IDs. */
export async function findWorkspaceTask(workspaceId: string, taskId: string) {
  return TaskModel.findOne({ _id: taskId, workspaceId }).lean().exec();
}

/** Creates a task in a workspace. */
export async function createTask(input: Record<string, unknown>) {
  return new TaskModel(input).save();
}

/** Updates a task scoped to its workspace. */
export async function updateTask(workspaceId: string, taskId: string, patch: Record<string, unknown>) {
  return TaskModel.findOneAndUpdate({ _id: taskId, workspaceId }, { $set: patch }, { new: true, runValidators: true })
    .populate("assignees", "name email avatarUrl")
    .lean()
    .exec();
}

/** Deletes a task scoped to its workspace. */
export async function deleteTask(workspaceId: string, taskId: string) {
  return TaskModel.findOneAndDelete({ _id: taskId, workspaceId }).lean().exec();
}
