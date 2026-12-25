// Next.js inlines NEXT_PUBLIC_* values only when they are referenced literally.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
const key = (
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
)?.trim();

export type SupabaseConfig = { url: string; key: string };

export function supabaseConfig(): SupabaseConfig | null {
  if (!url || !key || !/^https?:\/\//.test(url)) return null;
  return { url, key };
}

export const GUEST_COOKIE = "mentor_guest";
