import { model, Schema, Types } from "mongoose";

const chatMessageSchema = new Schema(
  {
    workspaceId: { type: Types.ObjectId, ref: "Workspace", required: true, index: true },
    senderId: { type: Types.ObjectId, ref: "User", required: true },
    text: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: true },
);

export const ChatMessageModel = model("ChatMessage", chatMessageSchema);
