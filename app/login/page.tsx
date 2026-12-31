import type { Metadata } from "next";
import AuthForm from "@/components/auth/AuthForm";
import { param, type SearchParams } from "@/lib/params";

export const metadata: Metadata = { title: "Sign in | AI Coding Mentor" };

export default async function Login({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  return <AuthForm mode="login" next={param(params.next)} initialError={param(params.error)?.slice(0, 200)} />;
}
