import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { files, workspaceMembers, users, notifications } from "@/db/schema";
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
      id: files.id,
      name: files.name,
      size: files.size,
      mimeType: files.mimeType,
      url: files.url,
      createdAt: files.createdAt,
      uploadedBy: { id: users.id, name: users.name, avatar: users.avatar },
    })
    .from(files)
    .innerJoin(users, eq(files.uploadedByUserId, users.id))
    .where(eq(files.workspaceId, workspaceId));

  return NextResponse.json({ files: result });
}

export async function POST(
  req: NextRequest,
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

  const formData = await req.formData();
  const file = formData.get("file") as File;

  if (!file) return NextResponse.json({ error: "No file" }, { status: 400 });

  // In production: upload to S3/R2/Cloudinary. Here we simulate with a data URL for small files.
  const MAX_SIZE = 5 * 1024 * 1024; // 5MB
  if (file.size > MAX_SIZE) {
    return NextResponse.json({ error: "File too large (max 5MB)" }, { status: 413 });
  }

  const buffer = await file.arrayBuffer();
  const base64 = Buffer.from(buffer).toString("base64");
  const url = `data:${file.type};base64,${base64}`;

  const [savedFile] = await db
    .insert(files)
    .values({
      workspaceId,
      uploadedByUserId: session.userId,
      name: file.name,
      size: file.size,
      mimeType: file.type,
      url,
    })
    .returning();

  // Notify all workspace members
  const allMembers = await db
    .select()
    .from(workspaceMembers)
    .where(eq(workspaceMembers.workspaceId, workspaceId));

  const notifData = allMembers
    .filter((m) => m.userId !== session.userId)
    .map((m) => ({
      userId: m.userId,
      workspaceId,
      type: "file_shared" as const,
      title: "New File Shared",
      body: `${session.name} shared "${file.name}"`,
      link: `/dashboard/${workspaceId}?tab=files`,
    }));

  if (notifData.length > 0) {
    await db.insert(notifications).values(notifData);
  }

  return NextResponse.json({ file: savedFile });
}
