import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { documents, workspaceMembers, users } from "@/db/schema";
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
    .select({
      id: documents.id,
      title: documents.title,
      emoji: documents.emoji,
      content: documents.content,
      createdAt: documents.createdAt,
      updatedAt: documents.updatedAt,
      createdBy: { id: users.id, name: users.name, avatar: users.avatar },
    })
    .from(documents)
    .innerJoin(users, eq(documents.createdByUserId, users.id))
    .where(eq(documents.workspaceId, workspaceId));

  return NextResponse.json({ documents: result });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId } = await params;
  const { title, content, emoji } = await req.json();

  if (!title) return NextResponse.json({ error: "Title required" }, { status: 400 });

  const [member] = await db
    .select()
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, session.userId)));

  if (!member) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const [doc] = await db
    .insert(documents)
    .values({
      workspaceId,
      title,
      content: content || "",
      emoji: emoji || "📄",
      createdByUserId: session.userId,
      lastEditedByUserId: session.userId,
    })
    .returning();

  return NextResponse.json({ document: doc });
}
