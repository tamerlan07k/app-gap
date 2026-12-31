import { type GappyConfig, normalizeGappyConfig } from "~/lib/gappy";
import { createClient } from "~/lib/supabase/client";

// Gappy persistence. The config is purely cosmetic and per-user, so it lives on
// the Supabase auth user's `user_metadata` (like first_name) — this keeps the
// global server navbar a zero-extra-query render and needs no DB migration.

/**
 * Read the signed-in user's Gappy from auth metadata, normalized. Returns null
 * only when there is no session; a missing/partial config yields a valid
 * default via normalizeGappyConfig.
 */
export async function loadGappyFromDb(): Promise<GappyConfig | null> {
  try {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;
    return normalizeGappyConfig(user.user_metadata?.gappy);
  } catch {
    return null;
  }
}

/** Persist the Gappy config to the auth user's metadata. Throws on failure. */
export async function saveGappyToDb(config: GappyConfig): Promise<void> {
  const supabase = createClient();
  const { error } = await supabase.auth.updateUser({ data: { gappy: config } });
  if (error) throw new Error(error.message);
}
