import { redirect } from "next/navigation";
import Landing from "@/components/Landing";
import { param, type SearchParams } from "@/lib/params";

export default async function Home({ searchParams }: { searchParams: SearchParams }) {
  // Older links pointed into the workspace at "/". Send them to /mentor.
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const key of ["lab", "tab"]) {
    const value = param(params[key]);
    if (value) query.set(key, value.slice(0, 40));
  }
  if (query.size) redirect(`/mentor?${query}`);
  return <Landing />;
}
