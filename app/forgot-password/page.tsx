import type { Metadata } from "next";
import AuthForm from "@/components/auth/AuthForm";

export const metadata: Metadata = { title: "Reset password | AI Coding Mentor" };

export default function ForgotPassword() {
  return <AuthForm mode="forgot" />;
}
