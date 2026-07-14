import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { documents, workspaceMembers, users, notifications, workspaceMembers as wm } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getSession } from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string; docId: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId, docId } = await params;

  const [member] = await db
    .select()
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, session.userId)));

  if (!member) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const [doc] = await db
    .select()
    .from(documents)
    .where(and(eq(documents.id, docId), eq(documents.workspaceId, workspaceId)));

  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });

  return NextResponse.json({ document: doc });
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string; docId: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId, docId } = await params;

  const [member] = await db
    .select()
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, session.userId)));

  if (!member) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { title, content, emoji } = await req.json();

  const [doc] = await db
    .update(documents)
    .set({
      ...(title !== undefined && { title }),
      ...(content !== undefined && { content }),
      ...(emoji !== undefined && { emoji }),
      lastEditedByUserId: session.userId,
      updatedAt: new Date(),
    })
    .where(and(eq(documents.id, docId), eq(documents.workspaceId, workspaceId)))
    .returning();

  return NextResponse.json({ document: doc });
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string; docId: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId, docId } = await params;

  await db
    .delete(documents)
    .where(and(eq(documents.id, docId), eq(documents.workspaceId, workspaceId)));

  return NextResponse.json({ success: true });
}
