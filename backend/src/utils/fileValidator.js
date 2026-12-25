import crypto from "crypto";
import path from "path";
import multer from "multer";

export const FILE_LIMITS = {
  avatar: 5 * 1024 * 1024,
  image: 10 * 1024 * 1024,
  file: 25 * 1024 * 1024,
};

const IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
];

export const ALLOWED_MIME_TYPES = {
  avatar: [...IMAGE_MIME_TYPES],
  image: [...IMAGE_MIME_TYPES],
  file: [
    ...IMAGE_MIME_TYPES,
    "application/pdf",
    "text/plain",
    "application/zip",
    "application/x-zip-compressed",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-powerpoint",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  ],
};

const MAX_BASE_NAME_LENGTH = 80;

const formatMaxSizeMB = (bytes) => Math.round((bytes / (1024 * 1024)) * 10) / 10;

const normalizeAsciiSlug = (value) => {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "");
};

export const sanitizeFileName = (originalName = "file") => {
  const raw = typeof originalName === "string" ? originalName.trim() : "";
  if (!raw) return "file";

  const baseInput = path.posix.basename(raw.replace(/\\/g, "/"));
  const rawExt = path.posix.extname(baseInput);
  const rawName = rawExt ? baseInput.slice(0, -rawExt.length) : baseInput;

  const cleanedExt = rawExt
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 12);
  const safeExt = cleanedExt ? `.${cleanedExt}` : "";

  const safeBase = normalizeAsciiSlug(rawName)
    .replace(/\./g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_BASE_NAME_LENGTH)
    .replace(/-+$/g, "");

  return `${safeBase || "file"}${safeExt}`;
};

export const validateFile = (file, kind = "file") => {
  if (!file) {
    return {
      valid: false,
      error: "Không tìm thấy tệp tải lên.",
    };
  }

  const maxSize = Object.prototype.hasOwnProperty.call(FILE_LIMITS, kind)
    ? FILE_LIMITS[kind]
    : null;
  const allowedTypes = Object.prototype.hasOwnProperty.call(ALLOWED_MIME_TYPES, kind)
    ? ALLOWED_MIME_TYPES[kind]
    : null;

  if (!maxSize || !allowedTypes) {
    return {
      valid: false,
      error: "Loại tệp tải lên không được hỗ trợ.",
    };
  }

  if (!file.mimetype || !allowedTypes.includes(file.mimetype)) {
    const typeLabel =
      kind === "avatar"
        ? "ảnh đại diện (JPEG, PNG, WEBP, GIF)"
        : kind === "image"
          ? "hình ảnh (JPEG, PNG, WEBP, GIF)"
          : "tệp tin được hỗ trợ";
    return {
      valid: false,
      error: `Định dạng tệp không hợp lệ. Chỉ chấp nhận ${typeLabel}.`,
    };
  }

  if (typeof file.size === "number" && file.size > maxSize) {
    return {
      valid: false,
      error: `Dung lượng tệp vượt quá giới hạn tối đa ${formatMaxSizeMB(maxSize)}MB.`,
    };
  }

  if (typeof file.size === "number" && file.size <= 0) {
    return {
      valid: false,
      error: "Tệp tải lên đang trống.",
    };
  }

  return { valid: true };
};

export const isImageMimeType = (mimetype = "") => {
  if (typeof mimetype !== "string") return false;
  return IMAGE_MIME_TYPES.includes(mimetype.trim().toLowerCase());
};

export const buildStorageObjectKey = ({
  folder = "uploads",
  userId = "anon",
  originalName = "file",
} = {}) => {
  const safeFolder =
    String(folder || "uploads")
      .replace(/\\/g, "/")
      .split("/")
      .map((segment) => normalizeAsciiSlug(segment).replace(/\./g, "-"))
      .filter((segment) => segment && segment !== "." && segment !== "..")
      .join("/") || "uploads";

  const safeUserId =
    String(userId || "anon")
      .trim()
      .replace(/[^a-zA-Z0-9_-]/g, "")
      .slice(0, 64) || "anon";

  const sanitizedName = sanitizeFileName(originalName);
  const uniquePrefix = `${Date.now()}-${crypto.randomUUID().slice(0, 8)}`;

  return `${safeFolder}/${safeUserId}/${uniquePrefix}-${sanitizedName}`;
};

export const createUploadMiddleware = (kind = "file", fieldName = "file") => {
  const resolvedKind = Object.prototype.hasOwnProperty.call(FILE_LIMITS, kind)
    ? kind
    : "file";
  const maxSize = FILE_LIMITS[resolvedKind];
  const allowedTypes = ALLOWED_MIME_TYPES[resolvedKind];

  const uploader = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: maxSize,
    },
    fileFilter: (_req, file, cb) => {
      if (!file.mimetype || !allowedTypes.includes(file.mimetype)) {
        const typeLabel =
          resolvedKind === "avatar"
            ? "ảnh đại diện (JPEG, PNG, WEBP, GIF)"
            : resolvedKind === "image"
              ? "hình ảnh (JPEG, PNG, WEBP, GIF)"
              : "tệp tin được hỗ trợ";
        const error = new Error(
          `Định dạng tệp không hợp lệ. Chỉ chấp nhận ${typeLabel}.`
        );
        error.code = "INVALID_FILE_TYPE";
        return cb(error, false);
      }

      return cb(null, true);
    },
  }).single(fieldName);

  return (req, res, next) => {
    uploader(req, res, (err) => {
      if (!err) {
        return next();
      }

      if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
          return res.status(400).json({
            message: `Dung lượng tệp vượt quá giới hạn tối đa ${formatMaxSizeMB(maxSize)}MB.`,
          });
        }

        if (err.code === "LIMIT_UNEXPECTED_FILE") {
          return res.status(400).json({
            message: `Trường tải tệp không hợp lệ. Vui lòng sử dụng trường "${fieldName}".`,
          });
        }

        return res.status(400).json({
          message: "Không thể xử lý tệp tải lên. Vui lòng kiểm tra lại.",
        });
      }

      return res.status(400).json({
        message: err.message || "Tệp tải lên không hợp lệ.",
      });
    });
  };
};
