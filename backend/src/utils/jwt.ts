import jwt, { type JwtPayload } from "jsonwebtoken";
import { env } from "../config/env.js";
import type { TokenPair } from "../types/user.js";

interface TokenClaims {
  id: string;
  email: string;
}

/** Issues separate short-lived access and rotating refresh JWTs. */
export function issueTokenPair(user: TokenClaims): TokenPair {
  return {
    accessToken: jwt.sign(user, env.accessTokenSecret, { expiresIn: "15m" }),
    refreshToken: jwt.sign(user, env.refreshTokenSecret, { expiresIn: "7d" }),
  };
}

/** Verifies an access token and returns its identity claims. */
export function verifyAccessToken(token: string): TokenClaims {
  return parseClaims(jwt.verify(token, env.accessTokenSecret));
}

/** Verifies a refresh token and returns its identity claims. */
export function verifyRefreshToken(token: string): TokenClaims {
  return parseClaims(jwt.verify(token, env.refreshTokenSecret));
}

function parseClaims(payload: string | JwtPayload): TokenClaims {
  if (typeof payload === "string" || typeof payload.id !== "string" || typeof payload.email !== "string") {
    throw new jwt.JsonWebTokenError("Invalid token claims");
  }
  return { id: payload.id, email: payload.email };
}
