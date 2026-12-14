import { InvitationModel } from "../models/invitation.model.js";

/** Creates a workspace invitation record. */
export async function createInvitation(input: { workspaceId: string; email: string; tokenHash: string; invitedBy: string; expiresAt: Date }) {
  return new InvitationModel(input).save();
}

/** Loads an invitation by token hash while it remains valid. */
export async function findInvitationByTokenHash(tokenHash: string) {
  return InvitationModel.findOne({ tokenHash, acceptedAt: null, expiresAt: { $gt: new Date() } }).select("+tokenHash").exec();
}

/** Marks an invitation as accepted. */
export async function markInvitationAccepted(id: string) {
  return InvitationModel.findByIdAndUpdate(id, { acceptedAt: new Date() }, { new: true }).exec();
}

/** Removes an invitation that could not be delivered. */
export async function deleteInvitation(id: string) {
  return InvitationModel.findByIdAndDelete(id).exec();
}

/** Lists pending invitations for a workspace. */
export async function listWorkspaceInvitations(workspaceId: string) {
  return InvitationModel.find({ workspaceId, acceptedAt: null, expiresAt: { $gt: new Date() } })
    .select("email expiresAt createdAt")
    .lean()
    .exec();
}
