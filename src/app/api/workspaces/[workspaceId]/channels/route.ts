import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { channels, workspaceMembers } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getSession } from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId } = await params;

  const [member] = await db
    .select()
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, session.userId)));

  if (!member) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const result = await db
    .select()
    .from(channels)
    .where(eq(channels.workspaceId, workspaceId));

  return NextResponse.json({ channels: result });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId } = await params;
  const { name, description, isPrivate } = await req.json();

  if (!name) return NextResponse.json({ error: "Name required" }, { status: 400 });

  const [member] = await db
    .select()
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, session.userId)));

  if (!member) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const [channel] = await db
    .insert(channels)
    .values({ workspaceId, name: name.toLowerCase().replace(/\s+/g, "-"), description, isPrivate: isPrivate || false, createdByUserId: session.userId })
    .returning();

  return NextResponse.json({ channel });
}
