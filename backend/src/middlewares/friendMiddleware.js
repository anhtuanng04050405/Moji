import mongoose from "mongoose";
import Conversation from "../models/Conversation.js";
import Friend from "../models/Friend.js";

const pair = (a, b) => (a < b ? [a, b] : [b, a]);

export const checkFriendship = async (req, res, next) => {
  try {
    const me = req.user._id.toString();
    const recipientId = req.body?.recipientId ?? null;
    const memberIds = Array.isArray(req.body?.memberIds)
      ? req.body.memberIds
      : [];

    if (!recipientId && memberIds.length === 0) {
      return res
        .status(400)
        .json({ message: "Cần cung cấp recipientId hoặc memberIds" });
    }

    if (recipientId) {
      if (!mongoose.Types.ObjectId.isValid(recipientId)) {
        return res.status(400).json({ message: "recipientId không hợp lệ" });
      }

      const [userA, userB] = pair(me, recipientId.toString());
      const isFriend = await Friend.findOne({ userA, userB });

      if (!isFriend) {
        return res
          .status(403)
          .json({ message: "Bạn chưa kết bạn với người này" });
      }

      return next();
    }

    // Group or direct conversation creation using memberIds
    const uniqueOtherIds = [
      ...new Set(memberIds.map((id) => id?.toString()).filter((id) => id && id !== me)),
    ];

    if (uniqueOtherIds.length === 0) {
      return res
        .status(400)
        .json({ message: "Danh sách thành viên không hợp lệ" });
    }

    for (const memberId of uniqueOtherIds) {
      if (!mongoose.Types.ObjectId.isValid(memberId)) {
        return res
          .status(400)
          .json({ message: `memberId không hợp lệ: ${memberId}` });
      }
    }

    const friendChecks = uniqueOtherIds.map(async (memberId) => {
      const [userA, userB] = pair(me, memberId);
      const friend = await Friend.findOne({ userA, userB });
      return friend ? null : memberId;
    });

    const results = await Promise.all(friendChecks);
    const notFriends = results.filter(Boolean);

    if (notFriends.length > 0) {
      return res
        .status(403)
        .json({ message: "Bạn chỉ có thể thêm bạn bè vào cuộc trò chuyện!" });
    }

    return next();
  } catch (error) {
    console.error("Lỗi xảy ra khi checkFriendship:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const checkGroupMembership = async (req, res, next) => {
  try {
    const conversationId =
      req.body?.conversationId || req.params?.conversationId;
    const userId = req.user._id;

    if (!conversationId || !mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({ message: "conversationId không hợp lệ" });
    }

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res
        .status(404)
        .json({ message: "Không tìm thấy cuộc trò chuyện" });
    }

    const isMember = conversation.participants.some(
      (p) => p.userId.toString() === userId.toString()
    );

    if (!isMember) {
      return res.status(403).json({ message: "Bạn không ở trong group này." });
    }

    req.conversation = conversation;
    return next();
  } catch (error) {
    console.error("Lỗi xảy ra khi checkGroupMembership:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};
