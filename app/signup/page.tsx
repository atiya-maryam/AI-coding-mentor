import type { Metadata } from "next";
import AuthForm from "@/components/auth/AuthForm";
import { param, type SearchParams } from "@/lib/params";

export const metadata: Metadata = { title: "Create account | AI Coding Mentor" };

export default async function Signup({ searchParams }: { searchParams: SearchParams }) {
  return <AuthForm mode="signup" next={param((await searchParams).next)} />;
}
