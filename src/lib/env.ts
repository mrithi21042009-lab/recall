import type { SystemStatus } from "@/types/echo";

export const EMBEDDING_DIMENSIONS = 768;

function cleanEnv(value: string | undefined): string {
  if (!value) return "";
  const trimmed = value.trim();
  if (
    trimmed.startsWith("your_") ||
    trimmed.includes("your-project-ref") ||
    trimmed === "changeme"
  ) {
    return "";
  }
  return trimmed;
}

export function getServerConfig() {
  const geminiApiKey = cleanEnv(process.env.GEMINI_API_KEY);
  const geminiChatModel =
    cleanEnv(process.env.GEMINI_CHAT_MODEL) || "gemini-2.5-flash";
  const geminiEmbeddingModel =
    cleanEnv(process.env.GEMINI_EMBEDDING_MODEL) || "text-embedding-004";

  const supabaseUrl =
    cleanEnv(process.env.SUPABASE_URL) ||
    cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const supabaseServiceRoleKey = cleanEnv(process.env.SUPABASE_SERVICE_ROLE_KEY);
  const supabaseBucket =
    cleanEnv(process.env.SUPABASE_STORAGE_BUCKET) || "echo-documents";

  const maxUploadMbRaw = Number(process.env.MAX_UPLOAD_SIZE_MB || "20");
  const maxUploadSizeMb =
    Number.isFinite(maxUploadMbRaw) && maxUploadMbRaw > 0
      ? Math.min(maxUploadMbRaw, 50)
      : 20;

  return {
    geminiApiKey,
    geminiChatModel,
    geminiEmbeddingModel,
    supabaseUrl,
    supabaseServiceRoleKey,
    supabaseBucket,
    maxUploadSizeMb,
    isGeminiConfigured: Boolean(geminiApiKey),
    isSupabaseConfigured: Boolean(supabaseUrl && supabaseServiceRoleKey),
  };
}

export function getSystemStatus(): SystemStatus {
  const cfg = getServerConfig();
  return {
    supabase_configured: cfg.isSupabaseConfigured,
    gemini_configured: cfg.isGeminiConfigured,
    demo_mode: !cfg.isSupabaseConfigured || !cfg.isGeminiConfigured,
    storage_bucket: cfg.supabaseBucket,
    chat_model: cfg.geminiChatModel,
    embedding_model: cfg.geminiEmbeddingModel,
    max_upload_size_mb: cfg.maxUploadSizeMb,
  };
}
