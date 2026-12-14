import { ChatMessageModel } from "../models/chatMessage.model.js";

/** Saves a workspace chat message with safe sender details. */
export async function createChatMessage(workspaceId: string, senderId: string, text: string) {
  const message = await new ChatMessageModel({ workspaceId, senderId, text }).save();
  await message.populate("senderId", "name email avatarUrl");
  return message.toObject();
}

/** Returns the newest workspace chat messages in chronological order. */
export async function listRecentChatMessages(workspaceId: string, limit = 50) {
  const messages = await ChatMessageModel.find({ workspaceId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .populate("senderId", "name email avatarUrl")
    .lean()
    .exec();
  return messages.reverse();
}
