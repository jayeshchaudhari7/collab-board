import { Router } from "express";
import express from "express";
import { resolve } from "node:path";
import { authRouter } from "./auth.routes.js";
import { workspaceRouter } from "./workspace.routes.js";

const apiRouter = Router();

/** Mounts public uploads and versioned API route groups. */
apiRouter.use("/uploads", express.static(resolve(process.cwd(), "uploads"), { index: false }));
apiRouter.use("/auth", authRouter);
apiRouter.use("/workspaces", workspaceRouter);
apiRouter.get("/health", (_req, res) => res.status(200).json({ success: true, message: "API is healthy", data: {} }));

export { apiRouter };
