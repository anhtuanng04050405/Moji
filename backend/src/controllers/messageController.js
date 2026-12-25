import mongoose from "mongoose";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import { updateConversationAfterCreateMessage } from "../utils/messageHelper.js";

export const sendDirectMessage = async (req, res) => {
  try {
    const { recipientId, content, conversationId, imgUrl } = req.body || {};
    const senderId = req.user._id;

    const trimmedContent = typeof content === "string" ? content.trim() : "";
    const trimmedImgUrl = typeof imgUrl === "string" ? imgUrl.trim() : "";

    if (!trimmedContent && !trimmedImgUrl) {
      return res
        .status(400)
        .json({ message: "Thiếu nội dung tin nhắn hoặc hình ảnh" });
    }

    let conversation = null;

    if (conversationId) {
      if (!mongoose.Types.ObjectId.isValid(conversationId)) {
        return res.status(400).json({ message: "conversationId không hợp lệ" });
      }
      conversation = await Conversation.findById(conversationId);
      if (!conversation) {
        return res
          .status(404)
          .json({ message: "Không tìm thấy cuộc trò chuyện" });
      }
      const participantIds = conversation.participants.map((p) =>
        p.userId.toString()
      );
      if (
        !participantIds.includes(senderId.toString()) ||
        !participantIds.includes(recipientId.toString())
      ) {
        return res
          .status(403)
          .json({ message: "Bạn không thuộc cuộc trò chuyện này" });
      }
    } else {
      conversation = await Conversation.findOne({
        type: "direct",
        "participants.userId": { $all: [senderId, recipientId] },
      });
    }

    if (!conversation) {
      conversation = await Conversation.create({
        type: "direct",
        participants: [
          { userId: senderId, joinedAt: new Date() },
          { userId: recipientId, joinedAt: new Date() },
        ],
        lastMessageAt: new Date(),
        unreadCounts: new Map(),
      });
    }

    const message = await Message.create({
      conversationId: conversation._id,
      senderId,
      content: trimmedContent || undefined,
      imgUrl: trimmedImgUrl || undefined,
    });

    updateConversationAfterCreateMessage(conversation, message, senderId);
    await conversation.save();

    return res.status(201).json({ message });
  } catch (error) {
    console.error("Lỗi xảy ra khi gửi tin nhắn trực tiếp:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const sendGroupMessage = async (req, res) => {
  try {
    const { content, imgUrl } = req.body || {};
    const senderId = req.user._id;
    const conversation = req.conversation;

    const trimmedContent = typeof content === "string" ? content.trim() : "";
    const trimmedImgUrl = typeof imgUrl === "string" ? imgUrl.trim() : "";

    if (!trimmedContent && !trimmedImgUrl) {
      return res
        .status(400)
        .json({ message: "Thiếu nội dung tin nhắn hoặc hình ảnh" });
    }

    if (conversation.type !== "group") {
      return res
        .status(400)
        .json({ message: "Cuộc trò chuyện này không phải là nhóm" });
    }

    const message = await Message.create({
      conversationId: conversation._id,
      senderId,
      content: trimmedContent || undefined,
      imgUrl: trimmedImgUrl || undefined,
    });

    updateConversationAfterCreateMessage(conversation, message, senderId);
    await conversation.save();

    return res.status(201).json({ message });
  } catch (error) {
    console.error("Lỗi xảy ra khi gửi tin nhắn nhóm:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};
