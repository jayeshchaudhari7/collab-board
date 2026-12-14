import { model, Schema, Types } from "mongoose";

const memberSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: ["Admin", "Member"], required: true, default: "Member" },
    joinedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const workspaceSchema = new Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    description: { type: String, trim: true, maxlength: 240, default: "" },
    createdBy: { type: Types.ObjectId, ref: "User", required: true },
    members: { type: [memberSchema], default: [] },
  },
  { timestamps: true },
);

export const WorkspaceModel = model("Workspace", workspaceSchema);
