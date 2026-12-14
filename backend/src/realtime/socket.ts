import type { Server as HttpServer } from "node:http";
import { createAdapter } from "@socket.io/redis-adapter";
import { createClient, type RedisClientType } from "redis";
import { Server } from "socket.io";
import { env } from "../config/env.js";
import { findUserById } from "../DAO/user.dao.js";
import { createChatMessage, listRecentChatMessages } from "../DAO/chat.dao.js";
import { workspaceContainsUser } from "../DAO/workspace.dao.js";
import { toPublicUser } from "../types/user.js";
import { verifyAccessToken } from "../utils/jwt.js";
import { configureCache } from "../services/cache.js";

let redisPublisher: RedisClientType | undefined;
let redisSubscriber: RedisClientType | undefined;

/** Creates authenticated Socket.IO rooms and optional Redis-backed scaling. */
export async function createRealtimeServer(httpServer: HttpServer): Promise<Server> {
  const io = new Server(httpServer, {
    path: "/socket.io",
    serveClient: false,
    pingTimeout: 20000,
    pingInterval: 25000,
  });

  if (env.redisUrl) {
    redisPublisher = createClient({ url: env.redisUrl });
    redisSubscriber = redisPublisher.duplicate();
    redisPublisher.on("error", (error) => console.error("Redis publisher error:", error.name));
    redisSubscriber.on("error", (error) => console.error("Redis subscriber error:", error.name));
    await Promise.all([redisPublisher.connect(), redisSubscriber.connect()]);
    io.adapter(createAdapter(redisPublisher, redisSubscriber));
    configureCache(redisPublisher);
  }

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token;
      if (typeof token !== "string") return next(new Error("Authentication required"));
      const claims = verifyAccessToken(token);
      const user = await findUserById(claims.id);
      if (!user || user.email !== claims.email) return next(new Error("Authentication required"));
      socket.data.user = toPublicUser(user);
      next();
    } catch {
      next(new Error("Authentication required"));
    }
  });

  io.on("connection", (socket) => {
    const user = socket.data.user as ReturnType<typeof toPublicUser>;
    socket.on("workspace:join", async (workspaceId: unknown, callback?: (response: Record<string, unknown>) => void) => {
      try {
        if (typeof workspaceId !== "string" || !(await workspaceContainsUser(workspaceId, user.id))) {
          callback?.({ success: false, message: "Workspace access denied" });
          return;
        }
        const room = `workspace:${workspaceId}`;
        await socket.join(room);
        const messages = await listRecentChatMessages(workspaceId);
        callback?.({ success: true, messages });
        socket.to(room).emit("presence:changed", { user, status: "online" });
      } catch {
        callback?.({ success: false, message: "Unable to join workspace" });
      }
    });

    socket.on("chat:send", async (payload: { workspaceId?: unknown; text?: unknown }, callback?: (response: Record<string, unknown>) => void) => {
      try {
        const workspaceId = payload?.workspaceId;
        const text = typeof payload?.text === "string" ? payload.text.trim() : "";
        if (typeof workspaceId !== "string" || !text || text.length > 2000) {
          callback?.({ success: false, message: "Message must be 1–2000 characters" });
          return;
        }
        const room = `workspace:${workspaceId}`;
        if (!socket.rooms.has(room) || !(await workspaceContainsUser(workspaceId, user.id))) {
          callback?.({ success: false, message: "Join the workspace before sending a message" });
          return;
        }
        const message = await createChatMessage(workspaceId, user.id, text);
        io.to(room).emit("chat:message", message);
        callback?.({ success: true });
      } catch {
        callback?.({ success: false, message: "Unable to send message" });
      }
    });

    socket.on("disconnecting", () => {
      for (const room of socket.rooms) {
        if (room.startsWith("workspace:")) {
          socket.to(room).emit("presence:changed", { user, status: "offline" });
        }
      }
    });
  });

  return io;
}

/** Closes optional Redis clients during graceful server shutdown. */
export async function closeRealtimeClients(): Promise<void> {
  await Promise.all([
    redisPublisher?.isOpen ? redisPublisher.quit() : Promise.resolve(),
    redisSubscriber?.isOpen ? redisSubscriber.quit() : Promise.resolve(),
  ]);
  configureCache(undefined);
}
