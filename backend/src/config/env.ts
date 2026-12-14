import "dotenv/config";

const required = (name: string): string => {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
};

const accessSecret = required("ACCESS_TOKEN_SECRET");
const refreshSecret = required("REFRESH_TOKEN_SECRET");
if (accessSecret.length < 32 || refreshSecret.length < 32) {
  throw new Error("JWT secrets must each contain at least 32 characters");
}

const port = Number(process.env.PORT ?? 4000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("PORT must be a valid TCP port");
const smtpPort = Number(process.env.SMTP_PORT ?? 587);
if (!Number.isInteger(smtpPort) || smtpPort < 1 || smtpPort > 65535) throw new Error("SMTP_PORT must be a valid TCP port");
const frontendUrl = (process.env.FRONTEND_URL ?? "http://localhost:5173").replace(/\/+$/, "");
try {
  const parsedUrl = new URL(frontendUrl);
  if (!["http:", "https:"].includes(parsedUrl.protocol)) throw new Error();
} catch {
  throw new Error("FRONTEND_URL must be an absolute HTTP or HTTPS URL");
}

export const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV ?? "development",
  port,
  mongodbUri: required("MONGODB_URI"),
  accessTokenSecret: accessSecret,
  refreshTokenSecret: refreshSecret,
  frontendUrl,
  googleClientId: process.env.GOOGLE_CLIENT_ID ?? "",
  googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
  googleCallbackUrl: process.env.GOOGLE_CALLBACK_URL ?? "http://localhost:4000/api/v1/auth/google/callback",
  smtpHost: process.env.SMTP_HOST ?? "",
  smtpPort,
  smtpUser: process.env.SMTP_USER ?? "",
  smtpPassword: process.env.SMTP_PASSWORD ?? "",
  smtpFrom: process.env.SMTP_FROM ?? "Collab Board <no-reply@example.com>",
  redisUrl: process.env.REDIS_URL ?? "",
});
