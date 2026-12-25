import { createClient } from "@supabase/supabase-js";

const REQUIRED_SUPABASE_ENV_VARS = [
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_STORAGE_BUCKET",
];

let cachedClient = null;
let cachedSignature = "";

const isValidEnvValue = (value) => {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  return trimmed.length > 0 && !trimmed.startsWith("<");
};

const readEnvValue = (name) => {
  const raw = process.env[name];
  return typeof raw === "string" ? raw.trim() : "";
};

export const getSupabaseConfig = () => {
  return {
    url: readEnvValue("SUPABASE_URL").replace(/\/+$/, ""),
    serviceRoleKey: readEnvValue("SUPABASE_SERVICE_ROLE_KEY"),
    bucket: readEnvValue("SUPABASE_STORAGE_BUCKET"),
  };
};

export const getMissingSupabaseEnvVars = () => {
  return REQUIRED_SUPABASE_ENV_VARS.filter(
    (name) => !isValidEnvValue(process.env[name])
  );
};

export const isSupabaseStorageConfigured = () => {
  return getMissingSupabaseEnvVars().length === 0;
};

export const getSupabaseAdminClient = () => {
  const missingVars = getMissingSupabaseEnvVars();
  if (missingVars.length > 0) {
    throw new Error(
      `Supabase Storage chưa được cấu hình đầy đủ. Thiếu biến môi trường: ${missingVars.join(", ")}`
    );
  }

  const { url, serviceRoleKey } = getSupabaseConfig();
  const signature = `${url}|${serviceRoleKey}`;

  if (!cachedClient || cachedSignature !== signature) {
    cachedClient = createClient(url, serviceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    cachedSignature = signature;
  }

  return cachedClient;
};

export const getPublicStorageUrl = (objectKey) => {
  const { url, bucket } = getSupabaseConfig();

  if (!isValidEnvValue(url) || !isValidEnvValue(bucket)) {
    throw new Error(
      "Thiếu cấu hình SUPABASE_URL hoặc SUPABASE_STORAGE_BUCKET để tạo đường dẫn công khai."
    );
  }

  if (typeof objectKey !== "string" || !objectKey.trim()) {
    throw new Error("Khóa tệp (objectKey) trên Supabase Storage không hợp lệ.");
  }

  const normalizedKey = objectKey.trim().replace(/^\/+/, "");
  if (!normalizedKey) {
    throw new Error("Khóa tệp (objectKey) trên Supabase Storage không hợp lệ.");
  }

  const encodedPath = normalizedKey
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");

  return `${url}/storage/v1/object/public/${bucket}/${encodedPath}`;
};
