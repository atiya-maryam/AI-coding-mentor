const fallback = "/dashboard";

// Accept only same-origin absolute paths. Blocks "//evil.com", "/\\evil.com" and schemes.
export function safeNext(value: string | null | undefined): string {
  if (!value || value.length > 512) return fallback;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (/[\u0000-\u001f\\]/.test(value)) return fallback;
  try {
    const parsed = new URL(value, "http://local.invalid");
    if (parsed.origin !== "http://local.invalid") return fallback;
    return parsed.pathname + parsed.search + parsed.hash;
  } catch {
    return fallback;
  }
}

export const PROTECTED = ["/dashboard", "/settings", "/progress", "/history"];

export function isProtected(pathname: string) {
  return PROTECTED.some((path) => pathname === path || pathname.startsWith(path + "/"));
}
