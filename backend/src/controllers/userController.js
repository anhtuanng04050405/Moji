import User from "../models/User.js";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const authMe = async (req, res) => {
  try {
    return res.status(200).json({ user: req.user });
  } catch (error) {
    console.error("Lỗi khi gọi authMe:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const searchUserByUsername = async (req, res) => {
  try {
    const { username } = req.query;

    if (!username || !username.trim()) {
      return res
        .status(400)
        .json({ message: "Cần cung cấp username trong query." });
    }

    const user = await User.findOne({
      username: username.trim().toLowerCase(),
    }).select("_id displayName username avatarUrl");

    return res.status(200).json({ user });
  } catch (error) {
    console.error("Lỗi xảy ra khi searchUserByUsername:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const updateProfile = async (req, res) => {
  try {
    const { bio, phone, email, displayName } = req.body || {};
    const updates = {};

    if (displayName !== undefined) {
      if (typeof displayName !== "string" || !displayName.trim()) {
        return res
          .status(400)
          .json({ message: "displayName không được để trống" });
      }
      updates.displayName = displayName.trim();
    }

    if (bio !== undefined) {
      if (typeof bio !== "string" || bio.length > 500) {
        return res
          .status(400)
          .json({ message: "bio phải là chuỗi tối đa 500 ký tự" });
      }
      updates.bio = bio.trim();
    }

    if (phone !== undefined) {
      if (typeof phone !== "string") {
        return res.status(400).json({ message: "phone không hợp lệ" });
      }
      updates.phone = phone.trim();
    }

    if (email !== undefined) {
      if (typeof email !== "string" || !EMAIL_REGEX.test(email.trim())) {
        return res.status(400).json({ message: "Email không hợp lệ" });
      }
      const normalizedEmail = email.trim().toLowerCase();
      const existingEmail = await User.findOne({
        email: normalizedEmail,
        _id: { $ne: req.user._id },
      });
      if (existingEmail) {
        return res.status(409).json({ message: "Email đã được sử dụng" });
      }
      updates.email = normalizedEmail;
    }

    if (Object.keys(updates).length === 0) {
      return res
        .status(400)
        .json({ message: "Cần cung cấp ít nhất một trường để cập nhật" });
    }

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { new: true, runValidators: true }
    ).select("-hashedPassword");

    return res.status(200).json({ user: updatedUser });
  } catch (error) {
    console.error("Lỗi khi gọi updateProfile:", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};
