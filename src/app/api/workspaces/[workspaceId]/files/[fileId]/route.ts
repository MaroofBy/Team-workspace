import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { files, workspaceMembers } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getSession } from "@/lib/auth";

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string; fileId: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId, fileId } = await params;

  const [member] = await db
    .select()
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, session.userId)));

  if (!member) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const [file] = await db
    .select()
    .from(files)
    .where(and(eq(files.id, fileId), eq(files.workspaceId, workspaceId)));

  if (!file) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (file.uploadedByUserId !== session.userId && member.role === "member") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await db.delete(files).where(eq(files.id, fileId));

  return NextResponse.json({ success: true });
}
