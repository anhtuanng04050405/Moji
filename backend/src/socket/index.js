import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { Server } from "socket.io";
import Conversation from "../models/Conversation.js";
import User from "../models/User.js";

let io = null;
const onlineUsers = new Map();

export const getAllowedOrigins = () => {
  const raw = process.env.CLIENT_URL || "http://localhost:5173";
  const origins = raw
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean);

  return origins.length > 0 ? origins : ["http://localhost:5173"];
};

const extractSocketToken = (socket) => {
  const authToken = socket.handshake.auth?.token;
  if (typeof authToken === "string" && authToken.trim()) {
    const trimmed = authToken.trim();
    return trimmed.startsWith("Bearer ") ? trimmed.slice(7).trim() : trimmed;
  }

  const authHeader = socket.handshake.headers?.authorization;
  if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
    return authHeader.slice(7).trim();
  }

  return null;
};

const getOnlineUserIds = () => Array.from(onlineUsers.keys());

export const initSocket = (httpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: getAllowedOrigins(),
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = extractSocketToken(socket);
      if (!token) {
        return next(new Error("Thiếu access token xác thực Socket.IO"));
      }

      let decoded;
      try {
        decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
      } catch {
        return next(new Error("Access token không hợp lệ hoặc đã hết hạn"));
      }

      if (!decoded?.userId || !mongoose.Types.ObjectId.isValid(decoded.userId)) {
        return next(new Error("Payload token không hợp lệ"));
      }

      const userExists = await User.exists({ _id: decoded.userId });
      if (!userExists) {
        return next(new Error("Người dùng không tồn tại"));
      }

      socket.userId = decoded.userId.toString();
      return next();
    } catch (error) {
      console.error("Lỗi xác thực Socket.IO:", error);
      return next(new Error("Không thể xác thực kết nối realtime"));
    }
  });

  io.on("connection", async (socket) => {
    const userId = socket.userId;

    let userSockets = onlineUsers.get(userId);
    if (!userSockets) {
      userSockets = new Set();
      onlineUsers.set(userId, userSockets);
    }
    userSockets.add(socket.id);

    socket.join(userId);

    try {
      const conversations = await Conversation.find({
        "participants.userId": userId,
      })
        .select("_id")
        .lean();

      for (const convo of conversations) {
        socket.join(convo._id.toString());
      }
    } catch (error) {
      console.error("Lỗi khi tham gia phòng hội thoại:", error);
    }

    socket.emit("online-users", { userIds: getOnlineUserIds() });

    if (userSockets.size === 1) {
      socket.broadcast.emit("user-status", {
        userId,
        status: "online",
        lastSeen: null,
      });
    }

    socket.on("join-conversation", async (payload) => {
      try {
        const conversationId = payload?.conversationId;
        if (!conversationId || !mongoose.Types.ObjectId.isValid(conversationId)) {
          return;
        }

        const isParticipant = await Conversation.exists({
          _id: conversationId,
          "participants.userId": userId,
        });

        if (isParticipant) {
          socket.join(conversationId.toString());
        }
      } catch (error) {
        console.error("Lỗi khi join-conversation:", error);
      }
    });

    socket.on("leave-conversation", (payload) => {
      const conversationId = payload?.conversationId;
      if (!conversationId) return;
      socket.leave(conversationId.toString());
    });

    socket.on("disconnect", async () => {
      const sockets = onlineUsers.get(userId);
      if (!sockets) return;

      sockets.delete(socket.id);

      if (sockets.size === 0) {
        onlineUsers.delete(userId);
        const lastSeen = new Date();

        try {
          await User.findByIdAndUpdate(userId, { lastSeen });
        } catch (error) {
          console.error("Lỗi khi cập nhật lastSeen:", error);
        }

        io.emit("user-status", {
          userId,
          status: "offline",
          lastSeen: lastSeen.toISOString(),
        });
        io.emit("online-users", { userIds: getOnlineUserIds() });
      }
    });
  });

  return io;
};

export const emitNewMessage = (conversation, message) => {
  if (!io || !conversation || !message) return;

  const conversationId = conversation._id?.toString();
  const participantIds = (conversation.participants || [])
    .map((p) => (p?._id ?? p?.userId?._id ?? p?.userId ?? p)?.toString())
    .filter(Boolean);

  const targets = [...new Set([conversationId, ...participantIds].filter(Boolean))];
  if (targets.length === 0) return;

  io.to(targets).emit("new-message", {
    message,
    conversation,
  });
};

export const emitReadMessage = ({
  conversationId,
  participantIds = [],
  seenBy = [],
  userId,
  lastMessageAt = null,
}) => {
  if (!io || !conversationId) return;

  const targets = [
    ...new Set(
      [conversationId.toString(), ...participantIds.map((id) => id?.toString())].filter(
        Boolean
      )
    ),
  ];
  if (targets.length === 0) return;

  io.to(targets).emit("read-message", {
    conversationId: conversationId.toString(),
    seenBy,
    userId: userId?.toString(),
    lastMessageAt,
  });
};

export const emitNewGroup = (formattedConversation) => {
  if (!io || !formattedConversation) return;

  const conversationId = formattedConversation._id?.toString();
  const participantIds = (formattedConversation.participants || [])
    .map((p) => (p?._id ?? p?.userId?._id ?? p?.userId ?? p)?.toString())
    .filter(Boolean);

  if (participantIds.length === 0) return;

  if (conversationId) {
    io.in(participantIds).socketsJoin(conversationId);
  }

  io.to(participantIds).emit("new-group", {
    conversation: formattedConversation,
  });
};

export const emitFriendRequestReceived = (toUserId, request) => {
  if (!io || !toUserId || !request) return;
  io.to(toUserId.toString()).emit("friend-request-received", { request });
};

export const emitFriendRequestAccepted = (toUserId, newFriend) => {
  if (!io || !toUserId || !newFriend) return;
  io.to(toUserId.toString()).emit("friend-request-accepted", { newFriend });
};
