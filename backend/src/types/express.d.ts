import type { PublicUser } from "./user.js";

declare global {
  namespace Express {
    interface User extends PublicUser {}
    interface Request {
      user?: PublicUser;
      workspaceRole?: "Admin" | "Member";
    }
  }
}

export {};
