import express from "express";
import { uploadChatFile } from "../controllers/uploadController.js";
import { createUploadMiddleware } from "../utils/fileValidator.js";

const router = express.Router();

router.post("/", createUploadMiddleware("file", "file"), uploadChatFile);

export default router;
