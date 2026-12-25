import type { Metadata } from "next";
import AuthForm from "@/components/auth/AuthForm";

export const metadata: Metadata = { title: "New password | AI Coding Mentor" };

export default function ResetPassword() {
  return <AuthForm mode="reset" />;
}
