import fs from "fs";
import path from "path";
import { createClient } from "@supabase/supabase-js";
import { env } from "./env";

const LOCAL_STORAGE_ROOT = path.join(process.cwd(), "data", "local-storage");

function getSupabaseAdmin() {
  return createClient(env.supabaseUrl(), env.supabaseServiceKey(), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function safeStoragePath(relativePath: string): string {
  const normalized = relativePath.replace(/\\/g, "/").replace(/^\/+/, "");
  if (normalized.includes("..")) {
    throw new Error("Invalid storage path.");
  }
  return normalized;
}

export async function uploadAudioObject(params: {
  storagePath: string;
  buffer: Buffer;
  contentType: string;
}): Promise<string> {
  const cleanPath = safeStoragePath(params.storagePath);

  if (env.isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    const { error } = await supabase.storage
      .from(env.supabaseBucket())
      .upload(cleanPath, params.buffer, {
        contentType: params.contentType,
        upsert: true,
      });
    if (error) {
      throw new Error(`Storage upload failed: ${error.message}`);
    }
    return cleanPath;
  }

  // Local dev fallback (persists inside data/local-storage/)
  const fullPath = path.join(LOCAL_STORAGE_ROOT, cleanPath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, params.buffer);
  return cleanPath;
}

export async function readAudioObject(
  storagePath: string
): Promise<{ buffer: Buffer } | null> {
  const cleanPath = safeStoragePath(storagePath);

  if (env.isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.storage
      .from(env.supabaseBucket())
      .download(cleanPath);
    if (error || !data) return null;
    const arr = await data.arrayBuffer();
    return { buffer: Buffer.from(arr) };
  }

  const fullPath = path.join(LOCAL_STORAGE_ROOT, cleanPath);
  if (!fs.existsSync(fullPath)) return null;
  return { buffer: fs.readFileSync(fullPath) };
}

export async function getSignedAudioUrl(
  storagePath: string,
  fallbackProxyUrl: string
): Promise<string> {
  const cleanPath = safeStoragePath(storagePath);

  if (env.isSupabaseConfigured()) {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase.storage
      .from(env.supabaseBucket())
      .createSignedUrl(cleanPath, 60 * 15); // 15-minute signed URL
    if (!error && data?.signedUrl) {
      return data.signedUrl;
    }
  }

  return fallbackProxyUrl;
}
