import express from "express";
import {
  authMe,
  searchUserByUsername,
  updateProfile,
  uploadAvatar,
} from "../controllers/userController.js";
import { createUploadMiddleware } from "../utils/fileValidator.js";

const router = express.Router();
const avatarUploadMiddleware = createUploadMiddleware("avatar", "file");

router.get("/me", authMe);
router.patch("/me", updateProfile);
router.get("/search", searchUserByUsername);
router.post("/uploadAvatar", avatarUploadMiddleware, uploadAvatar);
router.post("/upload-avatar", avatarUploadMiddleware, uploadAvatar);

export default router;
