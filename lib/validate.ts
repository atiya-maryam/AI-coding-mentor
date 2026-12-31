export function emailError(value: string) {
  const v = value.trim();
  if (!v) return "Enter your email.";
  if (v.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return "Enter a valid email like name@example.com.";
  return "";
}

/** 0–4. Length, mixed case, digits and symbols each add a point once length is at least 8. */
export function passwordScore(value: string) {
  if (value.length < 8) return value.length ? 1 : 0;
  let score = 1;
  if (/[a-z]/.test(value) && /[A-Z]/.test(value)) score++;
  if (/\d/.test(value)) score++;
  if (/[^A-Za-z0-9]/.test(value) || value.length >= 14) score++;
  return Math.min(4, score);
}

export function passwordError(value: string, isNew: boolean) {
  if (!value) return "Enter your password.";
  if (isNew && value.length < 8) return "Use at least 8 characters.";
  if (value.length > 72) return "Use 72 characters or fewer.";
  return "";
}
