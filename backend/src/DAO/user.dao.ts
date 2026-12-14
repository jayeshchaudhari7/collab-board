import { UserModel, type UserSchemaType } from "../models/user.model.js";
import type { RegisterInput } from "../types/user.js";
import type { HydratedDocument } from "mongoose";

type UserDocument = HydratedDocument<UserSchemaType>;

/** Creates a password-based account. @param input Registration fields. @returns The saved user. @throws Database errors. */
export async function createUser(input: Pick<RegisterInput, "name" | "email"> & Partial<Pick<RegisterInput, "password">> & { googleId?: string; avatarUrl?: string | null }): Promise<UserDocument> {
  const user = new UserModel(input);
  return user.save();
}

/** Looks up an account by normalized email and selects authentication secrets when requested. */
export async function findUserByEmail(email: string, includeSecrets = false): Promise<UserDocument | null> {
  const query = UserModel.findOne({ email: email.toLowerCase() });
  if (includeSecrets) query.select("+password +refreshToken +resetTokenHash +resetTokenExpiresAt +googleId");
  return query.exec();
}

/** Finds a user by ID. @param id MongoDB user ID. @returns User or null. @throws Database errors. */
export async function findUserById(id: string): Promise<UserDocument | null> {
  return UserModel.findById(id).exec();
}

/** Finds a user and selects the persisted refresh token. */
export async function findUserByIdWithRefreshToken(id: string): Promise<UserDocument | null> {
  return UserModel.findById(id).select("+refreshToken").exec();
}

/** Persists the active refresh token for a user. */
export async function updateRefreshToken(id: string, refreshToken: string): Promise<UserDocument | null> {
  return UserModel.findByIdAndUpdate(id, { refreshToken }, { new: true }).select("+refreshToken").exec();
}

/** Atomically replaces a refresh token only when it is still the persisted token. */
export async function rotateRefreshToken(id: string, currentToken: string, nextToken: string): Promise<UserDocument | null> {
  return UserModel.findOneAndUpdate({ _id: id, refreshToken: currentToken }, { refreshToken: nextToken }, { new: true }).select("+refreshToken").exec();
}

/** Invalidates the active refresh token for a user. */
export async function clearRefreshToken(id: string): Promise<UserDocument | null> {
  return UserModel.findByIdAndUpdate(id, { refreshToken: null }, { new: true }).exec();
}

/** Finds a Google account by its provider subject. */
export async function findUserByGoogleId(googleId: string): Promise<UserDocument | null> {
  return UserModel.findOne({ googleId }).select("+googleId").exec();
}

/** Updates a user's safe profile fields. */
export async function updateUserProfile(id: string, patch: { name?: string; avatarUrl?: string | null }): Promise<UserDocument | null> {
  return UserModel.findByIdAndUpdate(id, { $set: patch }, { new: true, runValidators: true }).exec();
}

/** Stores a one-time password reset hash and expiry. */
export async function setPasswordResetToken(id: string, hash: string, expiresAt: Date): Promise<UserDocument | null> {
  return UserModel.findByIdAndUpdate(id, { resetTokenHash: hash, resetTokenExpiresAt: expiresAt }, { new: true }).exec();
}

/** Associates a verified Google identity with an existing email account. */
export async function linkGoogleAccount(id: string, googleId: string, avatarUrl?: string): Promise<UserDocument | null> {
  return UserModel.findByIdAndUpdate(id, { googleId, ...(avatarUrl ? { avatarUrl } : {}) }, { new: true, runValidators: true }).exec();
}

/** Consumes a valid password-reset token while changing the password. */
export async function resetUserPassword(hash: string, password: string): Promise<NonNullable<UserDocument> | null> {
  const user = await UserModel.findOne({ resetTokenHash: hash, resetTokenExpiresAt: { $gt: new Date() } })
    .select("+resetTokenHash +resetTokenExpiresAt +refreshToken");
  if (!user) return null;
  user.password = password;
  user.resetTokenHash = null;
  user.resetTokenExpiresAt = null;
  user.refreshToken = null;
  await user.save();
  return user;
}

