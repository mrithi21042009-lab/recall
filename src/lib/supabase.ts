import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getServerConfig } from "./env";

let cachedAdmin: SupabaseClient | null = null;
let cachedKey = "";

export function getSupabaseAdmin(): SupabaseClient | null {
  const cfg = getServerConfig();
  if (!cfg.isSupabaseConfigured) return null;

  const signature = `${cfg.supabaseUrl}::${cfg.supabaseServiceRoleKey}`;
  if (!cachedAdmin || cachedKey !== signature) {
    cachedAdmin = createClient(cfg.supabaseUrl, cfg.supabaseServiceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
    cachedKey = signature;
  }
  return cachedAdmin;
}

export async function uploadFileToSupabaseStorage(
  storagePath: string,
  buffer: Buffer,
  contentType: string
): Promise<string> {
  const supabase = getSupabaseAdmin();
  const { supabaseBucket } = getServerConfig();
  if (!supabase) {
    return `demo/${storagePath}`;
  }

  const { error } = await supabase.storage
    .from(supabaseBucket)
    .upload(storagePath, buffer, {
      contentType,
      upsert: false,
    });

  if (error) {
    throw new Error(`Supabase Storage upload failed: ${error.message}`);
  }

  return storagePath;
}

export async function deleteFileFromSupabaseStorage(
  storagePath: string
): Promise<void> {
  const supabase = getSupabaseAdmin();
  const { supabaseBucket } = getServerConfig();
  if (!supabase || !storagePath || storagePath.startsWith("demo/")) {
    return;
  }

  await supabase.storage.from(supabaseBucket).remove([storagePath]);
}
