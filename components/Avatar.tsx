import { UserRound } from "lucide-react";
import { initials } from "@/lib/names";

/** Initials on a warm gradient. Shows a person icon until the learner adds a name. */
export default function Avatar({ name, size = 34 }: { name: string; size?: number }) {
  const text = initials(name);
  return (
    <span
      className="avatar-initials"
      data-empty={!text}
      style={{ width: size, height: size, fontSize: Math.round(size * (text.length > 1 ? 0.36 : 0.42)) }}
      aria-hidden="true"
    >
      {text || <UserRound size={Math.round(size * 0.5)} />}
    </span>
  );
}
