import mongoose from "mongoose";
import Friend from "../models/Friend.js";
import FriendRequest from "../models/FriendRequest.js";
import User from "../models/User.js";
import {
  emitFriendRequestAccepted,
  emitFriendRequestReceived,
} from "../socket/index.js";

const pair = (a, b) => (a < b ? [a, b] : [b, a]);

export const sendFriendRequest = async (req, res) => {
  try {
    const { to, message } = req.body || {};
    const from = req.user._id;

    if (!to || !mongoose.Types.ObjectId.isValid(to)) {
      return res.status(400).json({ message: "ID người nhận (to) không hợp lệ" });
    }

    if (from.toString() === to.toString()) {
      return res
        .status(400)
        .json({ message: "Không thể gửi lời mời kết bạn cho chính mình" });
    }

    const userExists = await User.exists({ _id: to });
    if (!userExists) {
      return res.status(404).json({ message: "Người dùng không tồn tại" });
    }

    const [userA, userB] = pair(from.toString(), to.toString());

    const [alreadyFriends, existingRequest] = await Promise.all([
      Friend.findOne({ userA, userB }),
      FriendRequest.findOne({
        $or: [
          { from, to },
          { from: to, to: from },
        ],
      }),
    ]);

    if (alreadyFriends) {
      return res.status(400).json({ message: "Hai người đã là bạn bè" });
    }

    if (existingRequest) {
      return res
        .status(400)
        .json({ message: "Đã có lời mời kết bạn đang chờ" });
    }

    const request = await FriendRequest.create({
      from,
      to,
      message: message?.trim(),
    });

    const populatedRequest = await FriendRequest.findById(request._id)
      .populate("from", "_id username displayName avatarUrl lastSeen")
      .lean();

    emitFriendRequestReceived(to.toString(), populatedRequest || request);

    return res.status(201).json({
      message: "Gửi lời mời kết bạn thành công",
      requestId: request._id,
      request,
    });
  } catch (error) {
    console.error("Lỗi khi gửi yêu cầu kết bạn:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const acceptFriendRequest = async (req, res) => {
  try {
    const { requestId } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(requestId)) {
      return res.status(400).json({ message: "requestId không hợp lệ" });
    }

    const request = await FriendRequest.findById(requestId);
    if (!request) {
      return res
        .status(404)
        .json({ message: "Không tìm thấy lời mời kết bạn" });
    }

    if (request.to.toString() !== userId.toString()) {
      return res
        .status(403)
        .json({ message: "Bạn không có quyền chấp nhận lời mời này" });
    }

    await Friend.create({
      userA: request.from,
      userB: request.to,
    });

    await FriendRequest.findByIdAndDelete(requestId);

    const [fromUser, accepterUser] = await Promise.all([
      User.findById(request.from)
        .select("_id username displayName avatarUrl lastSeen")
        .lean(),
      User.findById(userId)
        .select("_id username displayName avatarUrl lastSeen")
        .lean(),
    ]);

    if (accepterUser) {
      emitFriendRequestAccepted(request.from.toString(), {
        _id: accepterUser._id,
        username: accepterUser.username,
        displayName: accepterUser.displayName,
        avatarUrl: accepterUser.avatarUrl,
        lastSeen: accepterUser.lastSeen ?? null,
      });
    }

    return res.status(200).json({
      message: "Chấp nhận lời mời kết bạn thành công",
      newFriend: fromUser
        ? {
            _id: fromUser._id,
            username: fromUser.username,
            displayName: fromUser.displayName,
            avatarUrl: fromUser.avatarUrl,
            lastSeen: fromUser.lastSeen ?? null,
          }
        : null,
    });
  } catch (error) {
    console.error("Lỗi khi chấp nhận lời mời kết bạn:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const declineFriendRequest = async (req, res) => {
  try {
    const { requestId } = req.params;
    const userId = req.user._id;

    if (!mongoose.Types.ObjectId.isValid(requestId)) {
      return res.status(400).json({ message: "requestId không hợp lệ" });
    }

    const request = await FriendRequest.findById(requestId);
    if (!request) {
      return res
        .status(404)
        .json({ message: "Không tìm thấy lời mời kết bạn" });
    }

    if (request.to.toString() !== userId.toString()) {
      return res
        .status(403)
        .json({ message: "Bạn không có quyền từ chối lời mời này" });
    }

    await FriendRequest.findByIdAndDelete(requestId);

    return res.sendStatus(204);
  } catch (error) {
    console.error("Lỗi khi từ chối lời mời kết bạn:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const getAllFriends = async (req, res) => {
  try {
    const userId = req.user._id;

    const friendships = await Friend.find({
      $or: [{ userA: userId }, { userB: userId }],
    })
      .populate("userA", "_id username displayName avatarUrl lastSeen")
      .populate("userB", "_id username displayName avatarUrl lastSeen")
      .lean();

    if (!friendships.length) {
      return res.status(200).json({ friends: [] });
    }

    const friends = friendships
      .map((f) =>
        f.userA?._id?.toString() === userId.toString() ? f.userB : f.userA
      )
      .filter(Boolean);

    return res.status(200).json({ friends });
  } catch (error) {
    console.error("Lỗi khi lấy danh sách bạn bè:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const getFriendRequests = async (req, res) => {
  try {
    const userId = req.user._id;
    const populateFields = "_id username displayName avatarUrl";

    const [sent, received] = await Promise.all([
      FriendRequest.find({ from: userId })
        .populate("to", populateFields)
        .sort({ createdAt: -1 })
        .lean(),
      FriendRequest.find({ to: userId })
        .populate("from", populateFields)
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    return res.status(200).json({ sent, received });
  } catch (error) {
    console.error("Lỗi khi lấy danh sách yêu cầu kết bạn:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};
