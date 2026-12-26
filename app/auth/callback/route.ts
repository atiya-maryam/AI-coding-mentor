import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { GUEST_COOKIE, supabaseConfig } from "@/lib/supabase/config";
import { safeNext } from "@/lib/redirect";

// Handles email confirmation, password recovery and OAuth (PKCE code exchange).
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNext(searchParams.get("next"));
  const code = searchParams.get("code");
  const config = supabaseConfig();
  const fail = (reason: string) =>
    NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(reason)}`, origin));

  if (!config) return fail("Sign-in isn’t available right now. You can keep learning as a guest.");
  if (!code) return fail(searchParams.get("error_description") || "The sign-in link is invalid.");

  const store = await cookies();
  const supabase = createServerClient(config.url, config.key, {
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        list.forEach(({ name, value, options }) => store.set(name, value, options));
      },
    },
  });
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return fail("The link has expired or was already used. Request a new one.");
  store.delete(GUEST_COOKIE);
  const response = NextResponse.redirect(new URL(next, origin));
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
