import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";

// Redirect /dashboard/[workspaceId] → /dashboard (workspace is selected client-side)
export default async function WorkspacePage() {
  const session = await getSession();
  if (!session) redirect("/login");
  redirect("/dashboard");
}
