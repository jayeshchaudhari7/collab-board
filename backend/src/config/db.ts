import mongoose from "mongoose";
import { env } from "./env.js";

/** Connect to the configured MongoDB database before the HTTP server starts. */
export async function connectDatabase(): Promise<void> {
  await mongoose.connect(env.mongodbUri);
}
