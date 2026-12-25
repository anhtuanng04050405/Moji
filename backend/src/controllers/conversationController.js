import mongoose from "mongoose";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import { emitNewGroup, emitReadMessage } from "../socket/index.js";

const formatConversation = (convo) => {
  const obj = typeof convo.toObject === "function" ? convo.toObject() : convo;

  const participants = (obj.participants || []).map((p) => ({
    _id: p.userId?._id ?? p.userId,
    username: p.userId?.username,
    displayName: p.userId?.displayName,
    avatarUrl: p.userId?.avatarUrl ?? null,
    lastSeen: p.userId?.lastSeen ?? null,
    joinedAt: p.joinedAt,
  }));

  const unreadCounts =
    obj.unreadCounts instanceof Map
      ? Object.fromEntries(obj.unreadCounts)
      : obj.unreadCounts || {};

  return {
    ...obj,
    participants,
    unreadCounts,
  };
};

export const createConversation = async (req, res) => {
  try {
    const { type, name, memberIds } = req.body || {};
    const userId = req.user._id;

    if (
      !type ||
      !["direct", "group"].includes(type) ||
      !Array.isArray(memberIds) ||
      memberIds.length === 0
    ) {
      return res
        .status(400)
        .json({ message: "Thiếu type ('direct' | 'group') hoặc danh sách thành viên" });
    }

    const uniqueOtherIds = [
      ...new Set(
        memberIds
          .map((id) => id?.toString())
          .filter((id) => id && id !== userId.toString())
      ),
    ];

    if (type === "direct" && uniqueOtherIds.length !== 1) {
      return res
        .status(400)
        .json({ message: "Hội thoại direct cần đúng 1 thành viên khác" });
    }

    if (type === "group") {
      if (!name || !name.trim()) {
        return res.status(400).json({ message: "Tên nhóm là bắt buộc" });
      }
      if (uniqueOtherIds.length < 2) {
        return res
          .status(400)
          .json({ message: "Nhóm chat cần nhiều hơn 2 thành viên" });
      }
    }

    let conversation;

    if (type === "direct") {
      const otherUserId = uniqueOtherIds[0];

      conversation = await Conversation.findOne({
        type: "direct",
        "participants.userId": { $all: [userId, otherUserId] },
      });

      if (!conversation) {
        conversation = new Conversation({
          type: "direct",
          participants: [{ userId }, { userId: otherUserId }],
          lastMessageAt: new Date(),
        });
        await conversation.save();
      }
    } else {
      conversation = new Conversation({
        type: "group",
        participants: [
          { userId },
          ...uniqueOtherIds.map((id) => ({ userId: id })),
        ],
        group: {
          name: name.trim(),
          createdBy: userId,
        },
        lastMessageAt: new Date(),
      });
      await conversation.save();
    }

    await conversation.populate([
      {
        path: "participants.userId",
        select: "_id username displayName avatarUrl lastSeen",
      },
      { path: "seenBy", select: "_id username displayName avatarUrl" },
      { path: "lastMessage.senderId", select: "_id username displayName avatarUrl" },
    ]);

    const formatted = formatConversation(conversation);
    if (type === "group") {
      emitNewGroup(formatted);
    }

    return res.status(201).json({ conversation: formatted });
  } catch (error) {
    console.error("Lỗi khi tạo conversation:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const getConversations = async (req, res) => {
  try {
    const userId = req.user._id;
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 20, 1), 100);
    const skip = (page - 1) * limit;

    const filter = { "participants.userId": userId };

    const [conversations, total] = await Promise.all([
      Conversation.find(filter)
        .sort({ lastMessageAt: -1, updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate({
          path: "participants.userId",
          select: "_id username displayName avatarUrl lastSeen",
        })
        .populate({
          path: "lastMessage.senderId",
          select: "_id username displayName avatarUrl",
        })
        .populate({
          path: "seenBy",
          select: "_id username displayName avatarUrl",
        }),
      Conversation.countDocuments(filter),
    ]);

    const formatted = conversations.map(formatConversation);

    return res.status(200).json({
      conversations: formatted,
      pagination: {
        page,
        limit,
        total,
        hasMore: skip + formatted.length < total,
      },
    });
  } catch (error) {
    console.error("Lỗi xảy ra khi lấy conversations:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const getMessages = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = req.user._id;
    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 50, 1), 100);
    const { cursor } = req.query;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({ message: "conversationId không hợp lệ" });
    }

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ message: "Conversation không tồn tại" });
    }

    const isMember = conversation.participants.some(
      (p) => p.userId.toString() === userId.toString()
    );
    if (!isMember) {
      return res
        .status(403)
        .json({ message: "Bạn không thuộc cuộc trò chuyện này" });
    }

    const query = { conversationId };
    if (cursor) {
      const cursorDate = new Date(cursor);
      if (Number.isNaN(cursorDate.getTime())) {
        return res.status(400).json({ message: "cursor không hợp lệ" });
      }
      query.createdAt = { $lt: cursorDate };
    }

    let messages = await Message.find(query)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .lean();

    let nextCursor = null;
    if (messages.length > limit) {
      messages.pop();
      nextCursor = messages[messages.length - 1].createdAt.toISOString();
    }

    messages = messages.reverse();

    return res.status(200).json({
      messages,
      nextCursor,
    });
  } catch (error) {
    console.error("Lỗi xảy ra khi lấy messages:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const markAsSeen = async (req, res) => {
  try {
    const { conversationId } = req.params;
    const userId = req.user._id.toString();

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({ message: "conversationId không hợp lệ" });
    }

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ message: "Conversation không tồn tại" });
    }

    const isMember = conversation.participants.some(
      (p) => p.userId.toString() === userId
    );
    if (!isMember) {
      return res
        .status(403)
        .json({ message: "Bạn không thuộc cuộc trò chuyện này" });
    }

    const last = conversation.lastMessage;
    if (!last) {
      return res
        .status(200)
        .json({ message: "Không có tin nhắn để mark as seen." });
    }

    if (last.senderId?.toString() === userId) {
      return res.status(200).json({ message: "Sender không cần mark as seen." });
    }

    const updated = await Conversation.findByIdAndUpdate(
      conversationId,
      {
        $addToSet: { seenBy: userId },
        $set: { [`unreadCounts.${userId}`]: 0 },
      },
      { new: true }
    );

    const participantIds = conversation.participants.map((p) =>
      p.userId.toString()
    );
    emitReadMessage({
      conversationId,
      participantIds,
      seenBy: updated?.seenBy || [],
      userId,
      lastMessageAt: updated?.lastMessageAt || null,
    });

    return res.status(200).json({
      message: "Marked as seen",
      seenBy: updated?.seenBy || [],
      myUnreadCount: updated?.unreadCounts?.get(userId) || 0,
    });
  } catch (error) {
    console.error("Lỗi khi mark as seen:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};
