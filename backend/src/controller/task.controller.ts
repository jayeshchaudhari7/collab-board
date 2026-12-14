import type { RequestHandler } from "express";
import { createTask, deleteTask, findWorkspaceTask, listWorkspaceTasks, updateTask } from "../DAO/task.dao.js";
import { AppError } from "../utils/AppError.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { routeParam } from "../utils/routeParam.js";
import { cacheAside, invalidateCache } from "../services/cache.js";
import { workspaceContainsUsers } from "../DAO/workspace.dao.js";

/** Loads all tasks for a workspace board. */
export const list: RequestHandler = asyncHandler(async (req, res) => {
  const workspaceId = routeParam(req, "workspaceId");
  const tasks = await cacheAside(`workspace-tasks:${workspaceId}`, () => listWorkspaceTasks(workspaceId));
  sendSuccess(res, 200, "Tasks loaded", { tasks });
});

/** Creates a task and broadcasts a board update to connected workspace members. */
export const create: RequestHandler = asyncHandler(async (req, res) => {
  if (!req.user) throw new AppError(401, "Invalid credentials");
  const assignees = req.body.assignees ?? [];
  if (!Array.isArray(assignees) || !(await workspaceContainsUsers(routeParam(req, "workspaceId"), assignees.map(String)))) {
    throw new AppError(422, "Validation failed", [{ field: "assignees", message: "Assignees must be workspace members" }]);
  }
  const task = await createTask({
    workspaceId: routeParam(req, "workspaceId"),
    createdBy: req.user.id,
    title: req.body.title,
    description: req.body.description ?? "",
    status: req.body.status ?? "todo",
    priority: req.body.priority ?? "medium",
    labels: req.body.labels ?? [],
    assignees,
    dueDate: req.body.dueDate || null,
  });
  const workspaceId = routeParam(req, "workspaceId");
  await invalidateCache(`workspace-tasks:${workspaceId}`);
  req.app.get("io")?.to(`workspace:${workspaceId}`).emit("board:updated", { action: "created", task });
  sendSuccess(res, 201, "Task created", { task });
});

/** Updates a task and broadcasts the change to workspace members. */
export const update: RequestHandler = asyncHandler(async (req, res) => {
  const workspaceId = routeParam(req, "workspaceId");
  const taskId = routeParam(req, "taskId");
  const existing = await findWorkspaceTask(workspaceId, taskId);
  if (!existing) throw new AppError(404, "Task not found");
  if (req.body.assignees !== undefined) {
    const assignees: unknown = req.body.assignees;
    if (!Array.isArray(assignees) || !(await workspaceContainsUsers(workspaceId, assignees.map(String)))) {
      throw new AppError(422, "Validation failed", [{ field: "assignees", message: "Assignees must be workspace members" }]);
    }
  }
  const patch: Record<string, unknown> = {
    title: req.body.title,
    description: req.body.description,
    status: req.body.status,
    priority: req.body.priority,
    labels: req.body.labels,
    assignees: req.body.assignees,
    dueDate: req.body.dueDate,
  };
  for (const key of Object.keys(patch)) {
    if (patch[key] === undefined) delete patch[key];
  }
  const task = await updateTask(workspaceId, taskId, patch);
  if (!task) throw new AppError(404, "Task not found");
  await invalidateCache(`workspace-tasks:${workspaceId}`);
  req.app.get("io")?.to(`workspace:${workspaceId}`).emit("board:updated", { action: "updated", task });
  sendSuccess(res, 200, "Task updated", { task });
});

/** Deletes a task and broadcasts the change to workspace members. */
export const remove: RequestHandler = asyncHandler(async (req, res) => {
  const workspaceId = routeParam(req, "workspaceId");
  const taskId = routeParam(req, "taskId");
  const task = await deleteTask(workspaceId, taskId);
  if (!task) throw new AppError(404, "Task not found");
  await invalidateCache(`workspace-tasks:${workspaceId}`);
  req.app.get("io")?.to(`workspace:${workspaceId}`).emit("board:updated", { action: "deleted", taskId });
  sendSuccess(res, 200, "Task deleted", {});
});
