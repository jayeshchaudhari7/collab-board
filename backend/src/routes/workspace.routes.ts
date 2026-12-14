import { Router } from "express";
import { body, param } from "express-validator";
import { authenticate } from "../middleware/auth.middleware.js";
import { requireWorkspaceMember, requireWorkspaceRole } from "../middleware/workspace.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { acceptInvitation, create, get, invite, list, listInvitations, remove, update } from "../controller/workspace.controller.js";
import { create as createTask, list as listTasks, remove as removeTask, update as updateTask } from "../controller/task.controller.js";
import { taskValidator, workspaceIdValidator, inviteValidator } from "../validators/workspace.validator.js";

const workspaceRouter = Router();

/** Registers protected workspace and board endpoints. */
workspaceRouter.use(authenticate);
workspaceRouter.get("/", list);
workspaceRouter.post(
  "/",
  body("name").trim().isLength({ min: 2, max: 60 }).withMessage("Workspace name must be 2–60 characters"),
  body("description").optional().isString().isLength({ max: 240 }).withMessage("Description must be at most 240 characters"),
  validate,
  create,
);
workspaceRouter.post(
  "/invitations/accept",
  body("token").isString().notEmpty().withMessage("Invitation token is required"),
  validate,
  acceptInvitation,
);
workspaceRouter.get("/:workspaceId", workspaceIdValidator, validate, requireWorkspaceMember, get);
workspaceRouter.patch(
  "/:workspaceId",
  workspaceIdValidator,
  body("name").optional().trim().isLength({ min: 2, max: 60 }).withMessage("Workspace name must be 2–60 characters"),
  body("description").optional().isString().isLength({ max: 240 }).withMessage("Description must be at most 240 characters"),
  validate,
  requireWorkspaceMember,
  requireWorkspaceRole("Admin"),
  update,
);
workspaceRouter.delete("/:workspaceId", workspaceIdValidator, validate, requireWorkspaceMember, requireWorkspaceRole("Admin"), remove);
workspaceRouter.post(
  "/:workspaceId/invitations",
  workspaceIdValidator,
  inviteValidator,
  validate,
  requireWorkspaceMember,
  requireWorkspaceRole("Admin"),
  invite,
);
workspaceRouter.get(
  "/:workspaceId/invitations",
  workspaceIdValidator,
  validate,
  requireWorkspaceMember,
  requireWorkspaceRole("Admin"),
  listInvitations,
);
workspaceRouter.get("/:workspaceId/tasks", workspaceIdValidator, validate, requireWorkspaceMember, listTasks);
workspaceRouter.post(
  "/:workspaceId/tasks",
  workspaceIdValidator,
  taskValidator,
  body("assignees").optional().isArray({ max: 20 }).withMessage("Assignees must be an array of up to 20 users"),
  body("assignees.*").optional().isMongoId().withMessage("Invalid assignee ID"),
  validate,
  requireWorkspaceMember,
  createTask,
);
workspaceRouter.patch(
  "/:workspaceId/tasks/:taskId",
  workspaceIdValidator,
  param("taskId").isMongoId().withMessage("Invalid task ID"),
  body("title").optional().trim().isLength({ min: 1, max: 140 }).withMessage("Invalid task title"),
  body("status").optional().isIn(["todo", "in_progress", "review", "done"]).withMessage("Invalid task status"),
  body("priority").optional().isIn(["low", "medium", "high"]).withMessage("Invalid task priority"),
  body("assignees").optional().isArray({ max: 20 }).withMessage("Assignees must be an array of up to 20 users"),
  body("assignees.*").optional().isMongoId().withMessage("Invalid assignee ID"),
  validate,
  requireWorkspaceMember,
  updateTask,
);
workspaceRouter.delete(
  "/:workspaceId/tasks/:taskId",
  workspaceIdValidator,
  param("taskId").isMongoId().withMessage("Invalid task ID"),
  validate,
  requireWorkspaceMember,
  removeTask,
);

export { workspaceRouter };
