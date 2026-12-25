import { uploadBufferToStorage } from "../services/storageService.js";
import {
  buildStorageObjectKey,
  isImageMimeType,
  validateFile,
} from "../utils/fileValidator.js";

export const uploadChatFile = async (req, res) => {
  try {
    const file = req.file;
    if (!file) {
      return res.status(400).json({ message: "Vui lòng chọn tệp để tải lên." });
    }

    const isImage = isImageMimeType(file.mimetype);
    const validation = validateFile(file, isImage ? "image" : "file");
    if (!validation.valid) {
      return res.status(400).json({ message: validation.error });
    }

    const key = buildStorageObjectKey({
      folder: isImage ? "chat/images" : "chat/files",
      userId: req.user._id.toString(),
      originalName: file.originalname,
    });

    const uploaded = await uploadBufferToStorage({
      buffer: file.buffer,
      contentType: file.mimetype,
      key,
    });

    return res.status(201).json({
      url: uploaded.url,
      key: uploaded.key,
      fileName: file.originalname,
      fileType: file.mimetype,
      fileSize: file.size,
      isImage,
    });
  } catch (error) {
    console.error("Lỗi khi tải tệp chat lên:", error);
    return res.status(500).json({
      message: error.message || "Lỗi hệ thống khi tải tệp lên.",
    });
  }
};
