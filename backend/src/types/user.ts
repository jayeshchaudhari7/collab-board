import type { InferSchemaType, Types } from "mongoose";
import type { userSchema } from "../models/user.model.js";

export type User = InferSchemaType<typeof userSchema> & { _id: Types.ObjectId };
export type UserRole = "Admin" | "Member";

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  role: UserRole;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

/** Maps a user or safe user-shaped value to fields permitted in API responses. */
export function toPublicUser(user: Pick<User, "_id" | "name" | "email" | "role" | "avatarUrl">): PublicUser {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl ?? null,
    role: user.role,
  };
}
