import express from "express";
import cookieParser from "cookie-parser";
import morgan from "morgan";
import { env } from "./config/env.js";
import { apiRouter } from "./routes/index.routes.js";
import { notFound } from "./middleware/notFound.middleware.js";
import { errorMiddleware } from "./middleware/error.middleware.js";

const app = express();

app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(morgan(env.nodeEnv === "production" ? "combined" : "dev", {
  skip: (req) => req.url.split("?")[0] === "/api/v1/auth/google/callback",
}));
app.use("/api/v1", apiRouter);
app.use(notFound);
app.use(errorMiddleware);

export { app };
