import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  workspaces,
  workspaceMembers,
  channels,
  users,
} from "@/db/schema";
import { eq, inArray } from "drizzle-orm";
import { getSession } from "@/lib/auth";

export async function GET() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const memberships = await db
    .select({ workspaceId: workspaceMembers.workspaceId, role: workspaceMembers.role })
    .from(workspaceMembers)
    .where(eq(workspaceMembers.userId, session.userId));

  if (memberships.length === 0) return NextResponse.json({ workspaces: [] });

  const wsIds = memberships.map((m) => m.workspaceId);
  const wsData = await db
    .select()
    .from(workspaces)
    .where(inArray(workspaces.id, wsIds));

  const result = wsData.map((ws) => ({
    ...ws,
    role: memberships.find((m) => m.workspaceId === ws.id)?.role,
  }));

  return NextResponse.json({ workspaces: result });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { name, description, icon, color } = await req.json();
  if (!name) return NextResponse.json({ error: "Name required" }, { status: 400 });

  const [workspace] = await db
    .insert(workspaces)
    .values({ name, description, icon: icon || "🏢", color: color || "#6366f1", ownerId: session.userId })
    .returning();

  await db.insert(workspaceMembers).values({
    workspaceId: workspace.id,
    userId: session.userId,
    role: "owner",
  });

  // Create default channels
  await db.insert(channels).values([
    { workspaceId: workspace.id, name: "general", description: "General discussion", createdByUserId: session.userId },
    { workspaceId: workspace.id, name: "announcements", description: "Team announcements", createdByUserId: session.userId },
  ]);

  return NextResponse.json({ workspace });
}
