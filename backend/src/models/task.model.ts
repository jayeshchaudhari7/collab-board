import { model, Schema, Types } from "mongoose";

const taskSchema = new Schema(
  {
    workspaceId: { type: Types.ObjectId, ref: "Workspace", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, trim: true, maxlength: 2000, default: "" },
    status: { type: String, enum: ["todo", "in_progress", "review", "done"], default: "todo", index: true },
    priority: { type: String, enum: ["low", "medium", "high"], default: "medium" },
    labels: { type: [String], default: [] },
    assignees: [{ type: Types.ObjectId, ref: "User" }],
    dueDate: { type: Date, default: null },
    createdBy: { type: Types.ObjectId, ref: "User", required: true },
  },
  { timestamps: true },
);

export const TaskModel = model("Task", taskSchema);
