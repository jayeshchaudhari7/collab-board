import { body, param } from "express-validator";

/** Validates workspace creation and edits. */
export const workspaceValidator = [
  body("name").trim().isLength({ min: 2, max: 60 }).withMessage("Workspace name must be 2–60 characters"),
  body("description").optional().isString().isLength({ max: 240 }).withMessage("Description must be at most 240 characters"),
];

/** Validates task creation fields. */
export const taskValidator = [
  body("title").trim().isLength({ min: 1, max: 140 }).withMessage("Task title is required"),
  body("description").optional().isString().isLength({ max: 2000 }).withMessage("Description must be at most 2000 characters"),
  body("status").optional().isIn(["todo", "in_progress", "review", "done"]).withMessage("Invalid task status"),
  body("priority").optional().isIn(["low", "medium", "high"]).withMessage("Invalid task priority"),
];

/** Validates workspace identifier route parameters. */
export const workspaceIdValidator = [
  param("workspaceId").isMongoId().withMessage("Invalid workspace ID"),
];

/** Validates an email invitation address. */
export const inviteValidator = [
  body("email").isEmail().withMessage("Enter a valid email address").normalizeEmail(),
];
