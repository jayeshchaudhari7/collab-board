import { model, Schema, Types } from "mongoose";

const invitationSchema = new Schema(
  {
    workspaceId: { type: Types.ObjectId, ref: "Workspace", required: true, index: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    tokenHash: { type: String, required: true, select: false, unique: true },
    invitedBy: { type: Types.ObjectId, ref: "User", required: true },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
    acceptedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

export const InvitationModel = model("Invitation", invitationSchema);
