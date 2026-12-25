import {
  getPublicStorageUrl,
  getSupabaseAdminClient,
  getSupabaseConfig,
  isSupabaseStorageConfigured,
} from "../libs/supabase.js";

const normalizeKey = (key) => {
  if (typeof key !== "string") return "";
  return key.trim().replace(/^\/+/, "");
};

export const uploadBufferToStorage = async ({ buffer, contentType, key } = {}) => {
  const normalizedKey = normalizeKey(key);
  if (!normalizedKey) {
    throw new Error("Khóa tệp (key) tải lên Supabase Storage không hợp lệ.");
  }

  if (!buffer || !(Buffer.isBuffer(buffer) || buffer instanceof Uint8Array)) {
    throw new Error("Dữ liệu tệp tải lên không hợp lệ.");
  }

  const supabase = getSupabaseAdminClient();
  const { bucket } = getSupabaseConfig();
  const safeContentType =
    typeof contentType === "string" && contentType.trim()
      ? contentType.trim()
      : "application/octet-stream";

  const { error } = await supabase.storage
    .from(bucket)
    .upload(normalizedKey, buffer, {
      contentType: safeContentType,
      upsert: false,
    });

  if (error) {
    throw new Error(
      `Lỗi khi tải tệp lên Supabase Storage: ${error.message || "Không xác định"}`
    );
  }

  return {
    key: normalizedKey,
    url: getPublicStorageUrl(normalizedKey),
  };
};

export const deleteFromStorage = async (key) => {
  const normalizedKey = normalizeKey(key);
  if (!normalizedKey || !isSupabaseStorageConfigured()) {
    return {
      deleted: false,
      key: normalizedKey,
    };
  }

  try {
    const supabase = getSupabaseAdminClient();
    const { bucket } = getSupabaseConfig();

    const { error } = await supabase.storage
      .from(bucket)
      .remove([normalizedKey]);

    if (error) {
      console.error("Lỗi khi xóa tệp trên Supabase Storage:", error.message);
      return {
        deleted: false,
        key: normalizedKey,
      };
    }

    return {
      deleted: true,
      key: normalizedKey,
    };
  } catch (error) {
    console.error("Lỗi không mong đợi khi xóa tệp trên Supabase Storage:", error);
    return {
      deleted: false,
      key: normalizedKey,
    };
  }
};

export const extractKeyFromUrl = (url) => {
  if (typeof url !== "string" || !url.trim()) {
    return null;
  }

  const { bucket } = getSupabaseConfig();
  if (!bucket) {
    return null;
  }

  const marker = `/storage/v1/object/public/${bucket}/`;
  const trimmedUrl = url.trim();
  const markerIndex = trimmedUrl.indexOf(marker);
  if (markerIndex === -1) {
    return null;
  }

  const rawKey = trimmedUrl.slice(markerIndex + marker.length).split(/[?#]/)[0];
  const normalized = normalizeKey(rawKey);
  if (!normalized) {
    return null;
  }

  try {
    return normalized
      .split("/")
      .map((segment) => decodeURIComponent(segment))
      .join("/");
  } catch {
    return normalized;
  }
};
