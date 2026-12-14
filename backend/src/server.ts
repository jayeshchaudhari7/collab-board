import { createServer } from "node:http";
import mongoose from "mongoose";
import { app } from "./app.js";
import { connectDatabase } from "./config/db.js";
import { env } from "./config/env.js";
import { closeRealtimeClients, createRealtimeServer } from "./realtime/socket.js";

const httpServer = createServer(app);
let ioServer: Awaited<ReturnType<typeof createRealtimeServer>> | undefined;

async function start(): Promise<void> {
  await connectDatabase();
  ioServer = await createRealtimeServer(httpServer);
  app.set("io", ioServer);
  await new Promise<void>((resolve, reject) => {
    httpServer.once("error", reject);
    httpServer.listen(env.port, () => {
      httpServer.off("error", reject);
      console.log(`Collab Board API listening on http://localhost:${env.port}`);
    });
  });
}

async function shutdown(signal: string): Promise<void> {
  console.log(`${signal} received; shutting down`);
  try {
    const realtime = ioServer;
    if (realtime) await new Promise<void>((resolve) => realtime.close(() => resolve()));
    else await new Promise<void>((resolve, reject) => httpServer.close((error) => error ? reject(error) : resolve()));
    await Promise.all([mongoose.disconnect(), closeRealtimeClients()]);
  } catch (error) {
    console.error("Server shutdown failed:", { name: error instanceof Error ? error.name : "UnknownError" });
    process.exitCode = 1;
  }
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

start().catch(async (error: unknown) => {
  console.error("Server startup failed:", { name: error instanceof Error ? error.name : "UnknownError" });
  await Promise.all([mongoose.disconnect(), closeRealtimeClients()]);
  process.exitCode = 1;
});
