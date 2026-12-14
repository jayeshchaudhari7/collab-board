import { randomBytes, createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import type { RequestHandler } from "express";
import { clearRefreshToken, createUser, findUserByEmail, findUserByIdWithRefreshToken, resetUserPassword, rotateRefreshToken, setPasswordResetToken, updateRefreshToken, updateUserProfile } from "../DAO/user.dao.js";
import { env } from "../config/env.js";
import { isEmailConfigured, sendPasswordResetEmail } from "../services/email.js";
import { AppError } from "../utils/AppError.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { issueTokenPair, verifyRefreshToken } from "../utils/jwt.js";
import { toPublicUser, type LoginInput, type RegisterInput } from "../types/user.js";

const refreshCookieOptions = {
  httpOnly: true,
  secure: env.nodeEnv === "production",
  sameSite: "strict" as const,
  maxAge: 7 * 24 * 60 * 60 * 1000,
  path: "/api/v1/auth",
};

function setRefreshCookie(res: Parameters<RequestHandler>[1], token: string): void {
  res.cookie("refreshToken", token, refreshCookieOptions);
}

function clearRefreshCookie(res: Parameters<RequestHandler>[1]): void {
  res.clearCookie("refreshToken", { httpOnly: true, secure: env.nodeEnv === "production", sameSite: "strict", path: "/api/v1/auth" });
}

/** Registers an account and establishes a refresh-token cookie. */
export const register: RequestHandler = asyncHandler(async (req, res) => {
  const user = await createUser(req.body as RegisterInput);
  const tokens = issueTokenPair({ id: user._id.toString(), email: user.email });
  await updateRefreshToken(user._id.toString(), tokens.refreshToken);
  setRefreshCookie(res, tokens.refreshToken);
  sendSuccess(res, 201, "Registration successful", { accessToken: tokens.accessToken, user: toPublicUser(user) });
});

/** Verifies credentials without distinguishing an unknown email from a wrong password. */
export const login: RequestHandler = asyncHandler(async (req, res) => {
  const input = req.body as LoginInput;
  const user = await findUserByEmail(input.email, true);
  const passwordMatches = user?.password ? await bcrypt.compare(input.password, user.password) : false;
  if (!user || !passwordMatches) throw new AppError(401, "Invalid credentials");
  const tokens = issueTokenPair({ id: user._id.toString(), email: user.email });
  await updateRefreshToken(user._id.toString(), tokens.refreshToken);
  setRefreshCookie(res, tokens.refreshToken);
  sendSuccess(res, 200, "Login successful", { accessToken: tokens.accessToken, user: toPublicUser(user) });
});

/** Verifies the cookie and stored token, then rotates both JWTs. */
export const refresh: RequestHandler = asyncHandler(async (req, res) => {
  const token = req.cookies?.refreshToken as string | undefined;
  if (!token) throw new AppError(401, "Invalid credentials");
  let claims: ReturnType<typeof verifyRefreshToken>;
  try {
    claims = verifyRefreshToken(token);
  } catch {
    clearRefreshCookie(res);
    throw new AppError(401, "Invalid credentials");
  }
  const user = await findUserByIdWithRefreshToken(claims.id);
  if (!user || user.email !== claims.email || user.refreshToken !== token) {
    if (user) await clearRefreshToken(user._id.toString());
    clearRefreshCookie(res);
    throw new AppError(401, "Invalid credentials");
  }
  const tokens = issueTokenPair({ id: user._id.toString(), email: user.email });
  const rotated = await rotateRefreshToken(user._id.toString(), token, tokens.refreshToken);
  if (!rotated) {
    clearRefreshCookie(res);
    throw new AppError(401, "Invalid credentials");
  }
  setRefreshCookie(res, tokens.refreshToken);
  sendSuccess(res, 200, "Token refreshed", { accessToken: tokens.accessToken });
});

/** Invalidates the current refresh token and clears its cookie. */
export const logout: RequestHandler = asyncHandler(async (req, res) => {
  clearRefreshCookie(res);
  const token = req.cookies?.refreshToken as string | undefined;
  if (token) {
    let claims: ReturnType<typeof verifyRefreshToken> | null = null;
    try {
      claims = verifyRefreshToken(token);
    } catch {
      claims = null;
    }
    if (claims) {
      const user = await findUserByIdWithRefreshToken(claims.id);
      if (user?.refreshToken === token) await clearRefreshToken(claims.id);
    }
  }
  sendSuccess(res, 200, "Logout successful", {});
});

/** Returns the authenticated user's safe public profile. */
export const getMe: RequestHandler = asyncHandler(async (req, res) => {
  if (!req.user) throw new AppError(401, "Invalid credentials");
  sendSuccess(res, 200, "Profile loaded", { user: req.user });
});

/** Sends a password-reset link without disclosing whether an account exists. */
export const forgotPassword: RequestHandler = asyncHandler(async (req, res) => {
  if (!isEmailConfigured()) throw new AppError(503, "Email delivery is not configured");
  const email = String(req.body.email).toLowerCase();
  const user = await findUserByEmail(email);
  if (user) {
    const token = randomBytes(32).toString("hex");
    const hash = createHash("sha256").update(token).digest("hex");
    await setPasswordResetToken(user._id.toString(), hash, new Date(Date.now() + 30 * 60 * 1000));
    try {
      await sendPasswordResetEmail(user.email, token);
    } catch (error) {
      console.error("Password-reset email delivery failed:", { name: error instanceof Error ? error.name : "UnknownError" });
    }
  }
  sendSuccess(res, 200, "If an account exists, a reset link has been sent", {});
});

/** Consumes a one-time reset token and updates the password. */
export const resetPassword: RequestHandler = asyncHandler(async (req, res) => {
  const hash = createHash("sha256").update(String(req.body.token)).digest("hex");
  const user = await resetUserPassword(hash, String(req.body.password));
  if (!user) throw new AppError(400, "Reset token is invalid or expired");
  clearRefreshCookie(res);
  sendSuccess(res, 200, "Password reset successful", {});
});

/** Updates safe profile fields for the authenticated user. */
export const updateProfile: RequestHandler = asyncHandler(async (req, res) => {
  if (!req.user) throw new AppError(401, "Invalid credentials");
  const user = await updateUserProfile(req.user.id, { name: req.body.name });
  if (!user) throw new AppError(404, "User not found");
  sendSuccess(res, 200, "Profile updated", { user: toPublicUser(user) });
});

/** Saves the uploaded avatar URL for the authenticated user. */
export const updateAvatar: RequestHandler = asyncHandler(async (req, res) => {
  if (!req.user) throw new AppError(401, "Invalid credentials");
  if (!req.file) throw new AppError(422, "Avatar image is required");
  const user = await updateUserProfile(req.user.id, { avatarUrl: `/api/v1/uploads/${req.file.filename}` });
  if (!user) throw new AppError(404, "User not found");
  sendSuccess(res, 200, "Avatar updated", { user: toPublicUser(user) });
});

/** Completes a Google OAuth callback and redirects with the short-lived access token in the URL fragment. */
export const googleCallback: RequestHandler = asyncHandler(async (req, res) => {
  if (!req.user) throw new AppError(401, "Google sign-in failed");
  const tokens = issueTokenPair({ id: req.user.id, email: req.user.email });
  await updateRefreshToken(req.user.id, tokens.refreshToken);
  setRefreshCookie(res, tokens.refreshToken);
  res.redirect(`${env.frontendUrl}/auth/callback#access_token=${encodeURIComponent(tokens.accessToken)}`);
});

/** Redirects a Google OAuth failure back to the sign-in page with a safe message. */
export const googleFailure: RequestHandler = (_req, res) => {
  res.redirect(`${env.frontendUrl}/login?oauth=failed`);
};

