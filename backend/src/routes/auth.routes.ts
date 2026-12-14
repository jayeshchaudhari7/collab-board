import { Router } from "express";
import rateLimit from "express-rate-limit";
import multer from "multer";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";
import { randomUUID } from "node:crypto";
import { authenticate } from "../middleware/auth.middleware.js";
import { validate } from "../middleware/validate.middleware.js";
import { AppError } from "../utils/AppError.js";
import { forgotPassword, getMe, googleCallback, googleFailure, login, logout, refresh, register, resetPassword, updateAvatar, updateProfile } from "../controller/auth.controller.js";
import { configureGooglePassport, isGoogleOAuthConfigured, passport } from "../services/googlePassport.js";
import { loginValidator, profileValidator, registerValidator, resetPasswordValidator } from "../validators/auth.validator.js";
import { body } from "express-validator";

const authRouter = Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: true, legacyHeaders: false, handler: (_req, _res, next) => next(new AppError(429, "Too many sign-in attempts")) });
const resetLimiter = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: true, legacyHeaders: false, handler: (_req, _res, next) => next(new AppError(429, "Too many attempts. Please try again later.")) });

configureGooglePassport();
authRouter.use(passport.initialize());

const uploadDirectory = resolve(process.cwd(), "uploads");
mkdirSync(uploadDirectory, { recursive: true });
const acceptedMimeTypes: Record<string, string> = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };
const avatarUpload = multer({
  storage: multer.diskStorage({
    destination: uploadDirectory,
    filename: (_req, file, callback) => callback(null, `${randomUUID()}${acceptedMimeTypes[file.mimetype] ?? ".bin"}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!acceptedMimeTypes[file.mimetype]) return callback(new AppError(422, "Avatar must be a JPEG, PNG, or WebP image"));
    callback(null, true);
  },
});

/** Mounts account registration, login, token, profile, reset, and OAuth routes. */
authRouter.post("/register", registerValidator, validate, register);
authRouter.post("/login", loginLimiter, loginValidator, validate, login);
authRouter.post("/refresh", refresh);
authRouter.post("/logout", logout);
authRouter.get("/me", authenticate, getMe);
authRouter.post(
  "/forgot-password",
  resetLimiter,
  body("email").isEmail().withMessage("Enter a valid email address").normalizeEmail(),
  validate,
  forgotPassword,
);
authRouter.post("/reset-password", resetLimiter, resetPasswordValidator, validate, resetPassword);
authRouter.patch("/profile", authenticate, profileValidator, validate, updateProfile);
authRouter.post("/avatar", authenticate, avatarUpload.single("avatar"), updateAvatar);
authRouter.get(
  "/google",
  (_req, _res, next) => {
    if (!isGoogleOAuthConfigured()) return next(new AppError(503, "Google sign-in is not configured"));
    next();
  },
  passport.authenticate("google", { scope: ["profile", "email"], session: false }),
);
authRouter.get(
  "/google/callback",
  (_req, _res, next) => {
    if (!isGoogleOAuthConfigured()) return next(new AppError(503, "Google sign-in is not configured"));
    next();
  },
  passport.authenticate("google", { session: false, failureRedirect: "/api/v1/auth/google/failure" }),
  googleCallback,
);
authRouter.get("/google/failure", googleFailure);

export { authRouter };
