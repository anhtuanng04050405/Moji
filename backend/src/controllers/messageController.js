import mongoose from "mongoose";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import { emitNewMessage } from "../socket/index.js";
import { updateConversationAfterCreateMessage } from "../utils/messageHelper.js";

const POPULATE_USER_FIELDS = "_id username displayName avatarUrl lastSeen";

const formatConversationForSocket = (convo) => {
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

const normalizeFileMetadata = ({ fileUrl, fileName, fileType, fileSize } = {}) => {
  const trimmedFileUrl = typeof fileUrl === "string" ? fileUrl.trim() : "";
  const trimmedFileName = typeof fileName === "string" ? fileName.trim() : "";
  const trimmedFileType = typeof fileType === "string" ? fileType.trim() : "";
  const numericFileSize =
    typeof fileSize === "number" && Number.isFinite(fileSize) && fileSize >= 0
      ? fileSize
      : undefined;

  return {
    trimmedFileUrl,
    trimmedFileName,
    trimmedFileType,
    numericFileSize,
  };
};

const populateAndEmitNewMessage = async (conversation, message) => {
  await conversation.populate([
    { path: "participants.userId", select: POPULATE_USER_FIELDS },
    { path: "seenBy", select: POPULATE_USER_FIELDS },
    { path: "lastMessage.senderId", select: POPULATE_USER_FIELDS },
  ]);

  const formattedConversation = formatConversationForSocket(conversation);
  emitNewMessage(formattedConversation, message);
};

export const sendDirectMessage = async (req, res) => {
  try {
    const {
      recipientId,
      content,
      conversationId,
      imgUrl,
      fileUrl,
      fileName,
      fileType,
      fileSize,
    } = req.body || {};
    const senderId = req.user._id;

    const trimmedContent = typeof content === "string" ? content.trim() : "";
    const trimmedImgUrl = typeof imgUrl === "string" ? imgUrl.trim() : "";
    const {
      trimmedFileUrl,
      trimmedFileName,
      trimmedFileType,
      numericFileSize,
    } = normalizeFileMetadata({ fileUrl, fileName, fileType, fileSize });

    if (!trimmedContent && !trimmedImgUrl && !trimmedFileUrl) {
      return res
        .status(400)
        .json({ message: "Thiếu nội dung tin nhắn, hình ảnh hoặc tệp đính kèm" });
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
      fileUrl: trimmedFileUrl || undefined,
      fileName: trimmedFileName || undefined,
      fileType: trimmedFileType || undefined,
      fileSize: numericFileSize,
    });

    updateConversationAfterCreateMessage(conversation, message, senderId);
    await conversation.save();
    await populateAndEmitNewMessage(conversation, message);

    return res.status(201).json({ message });
  } catch (error) {
    console.error("Lỗi xảy ra khi gửi tin nhắn trực tiếp:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const sendGroupMessage = async (req, res) => {
  try {
    const { content, imgUrl, fileUrl, fileName, fileType, fileSize } =
      req.body || {};
    const senderId = req.user._id;
    const conversation = req.conversation;

    const trimmedContent = typeof content === "string" ? content.trim() : "";
    const trimmedImgUrl = typeof imgUrl === "string" ? imgUrl.trim() : "";
    const {
      trimmedFileUrl,
      trimmedFileName,
      trimmedFileType,
      numericFileSize,
    } = normalizeFileMetadata({ fileUrl, fileName, fileType, fileSize });

    if (!trimmedContent && !trimmedImgUrl && !trimmedFileUrl) {
      return res
        .status(400)
        .json({ message: "Thiếu nội dung tin nhắn, hình ảnh hoặc tệp đính kèm" });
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
      fileUrl: trimmedFileUrl || undefined,
      fileName: trimmedFileName || undefined,
      fileType: trimmedFileType || undefined,
      fileSize: numericFileSize,
    });

    updateConversationAfterCreateMessage(conversation, message, senderId);
    await conversation.save();
    await populateAndEmitNewMessage(conversation, message);

    return res.status(201).json({ message });
  } catch (error) {
    console.error("Lỗi xảy ra khi gửi tin nhắn nhóm:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};
