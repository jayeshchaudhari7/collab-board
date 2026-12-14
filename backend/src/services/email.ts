import nodemailer from "nodemailer";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

function createTransport() {
  if (!env.smtpHost || !env.smtpUser || !env.smtpPassword) {
    throw new AppError(503, "Email delivery is not configured");
  }
  return nodemailer.createTransport({
    host: env.smtpHost,
    port: env.smtpPort,
    secure: env.smtpPort === 465,
    auth: { user: env.smtpUser, pass: env.smtpPassword },
  });
}

/** Reports whether SMTP credentials are present. */
export function isEmailConfigured(): boolean {
  return Boolean(env.smtpHost && env.smtpUser && env.smtpPassword);
}

/** Sends a password-reset link to the account owner. */
export async function sendPasswordResetEmail(email: string, token: string): Promise<void> {
  const link = `${env.frontendUrl}/reset-password#token=${encodeURIComponent(token)}`;
  await createTransport().sendMail({
    from: env.smtpFrom,
    to: email,
    subject: "Reset your Collab Board password",
    text: `Use this link within 30 minutes to reset your password: ${link}`,
    html: `<p>Use the link below within 30 minutes to reset your password.</p><p><a href="${link}">Reset password</a></p>`,
  });
}

/** Sends a workspace invitation to the invited email address. */
export async function sendWorkspaceInvitationEmail(email: string, workspaceName: string, token: string): Promise<void> {
  const link = `${env.frontendUrl}/invite/accept#token=${encodeURIComponent(token)}`;
  await createTransport().sendMail({
    from: env.smtpFrom,
    to: email,
    subject: `You're invited to ${workspaceName}`,
    text: `Accept your workspace invitation: ${link}`,
    html: `<p>You were invited to join <strong>${escapeHtml(workspaceName)}</strong>.</p><p><a href="${link}">Accept invitation</a></p>`,
  });
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
}
