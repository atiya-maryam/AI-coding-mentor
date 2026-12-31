/** Collapses whitespace and limits the name to 60 characters. */
export function cleanName(raw: string) {
  return Array.from(raw.replace(/\s+/g, " ").trim()).slice(0, 60).join("").trim();
}

/** "Maryam" → "M", "Sara Khan" → "SK". Works with non-Latin letters. */
export function initials(name: string) {
  const words = cleanName(name).split(" ").filter(Boolean);
  if (!words.length) return "";
  const first = Array.from(words[0])[0] ?? "";
  const last = words.length > 1 ? (Array.from(words[words.length - 1])[0] ?? "") : "";
  return (first + last).toLocaleUpperCase();
}
