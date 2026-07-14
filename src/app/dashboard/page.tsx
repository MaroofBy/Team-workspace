import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { workspaceMembers, workspaces } from "@/db/schema";
import { eq, inArray } from "drizzle-orm";
import DashboardClient from "./DashboardClient";

export default async function DashboardPage() {
  const session = await getSession();
  if (!session) redirect("/login");

  const memberships = await db
    .select({ workspaceId: workspaceMembers.workspaceId, role: workspaceMembers.role })
    .from(workspaceMembers)
    .where(eq(workspaceMembers.userId, session.userId));

  let userWorkspaces: Array<{ id: string; name: string; icon: string; color: string; role: string }> = [];

  if (memberships.length > 0) {
    const wsIds = memberships.map((m) => m.workspaceId);
    const wsData = await db
      .select({ id: workspaces.id, name: workspaces.name, icon: workspaces.icon, color: workspaces.color })
      .from(workspaces)
      .where(inArray(workspaces.id, wsIds));

    userWorkspaces = wsData.map((ws) => ({
      ...ws,
      icon: ws.icon ?? "🚀",
      color: ws.color ?? "#6366f1",
      role: memberships.find((m) => m.workspaceId === ws.id)?.role ?? "member",
    }));
  }

  return (
    <DashboardClient
      user={{ id: session.userId, name: session.name, email: session.email }}
      initialWorkspaces={userWorkspaces}
    />
  );
}
