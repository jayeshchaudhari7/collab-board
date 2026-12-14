import passport from "passport";
import { Strategy as GoogleStrategy } from "passport-google-oauth20";
import { env } from "../config/env.js";
import { createUser, findUserByEmail, findUserByGoogleId, linkGoogleAccount } from "../DAO/user.dao.js";
import { AppError } from "../utils/AppError.js";
import { toPublicUser } from "../types/user.js";

let configured = false;

/** Configures the Google OAuth strategy when credentials are available. */
export function configureGooglePassport(): void {
  if (configured || !env.googleClientId || !env.googleClientSecret) return;
  configured = true;
  passport.use(new GoogleStrategy(
    {
      clientID: env.googleClientId,
      clientSecret: env.googleClientSecret,
      callbackURL: env.googleCallbackUrl,
      passReqToCallback: false,
    },
    async (_accessToken, _refreshToken, profile, done) => {
      try {
        const googleId = profile.id;
        const existingByGoogle = await findUserByGoogleId(googleId);
        if (existingByGoogle) return done(null, toPublicUser(existingByGoogle));
        const googleEmail = profile.emails?.[0];
        const email = googleEmail?.value?.toLowerCase();
        if (!googleEmail || !email || googleEmail.verified !== true) return done(new AppError(400, "Google did not provide a verified email address"));
        const existingByEmail = await findUserByEmail(email);
        const user = existingByEmail
          ? await linkGoogleAccount(existingByEmail._id.toString(), googleId, profile.photos?.[0]?.value)
          : await createUser({
              name: (profile.displayName || email.split("@")[0]).trim().slice(0, 50) || "Google user",
              email,
              googleId,
              avatarUrl: profile.photos?.[0]?.value ?? null,
            });
        if (!user) return done(new AppError(500, "Unable to complete Google sign-in"));
        return done(null, toPublicUser(user));
      } catch (error) {
        return done(error instanceof Error ? error : new Error("Google sign-in failed"));
      }
    },
  ));
}

/** Indicates whether valid Google OAuth credentials were configured. */
export function isGoogleOAuthConfigured(): boolean {
  return Boolean(env.googleClientId && env.googleClientSecret);
}

export { passport };
