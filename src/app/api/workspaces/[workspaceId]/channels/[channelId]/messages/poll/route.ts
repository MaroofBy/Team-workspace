import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { messages, workspaceMembers, users } from "@/db/schema";
import { eq, and, gt } from "drizzle-orm";
import { getSession } from "@/lib/auth";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string; channelId: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId, channelId } = await params;
  const url = new URL(req.url);
  const since = url.searchParams.get("since");

  const [member] = await db
    .select()
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, session.userId)));

  if (!member) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const conditions = [eq(messages.channelId, channelId)];
  if (since) {
    conditions.push(gt(messages.createdAt, new Date(since)));
  }

  const result = await db
    .select({
      id: messages.id,
      content: messages.content,
      isEdited: messages.isEdited,
      createdAt: messages.createdAt,
      updatedAt: messages.updatedAt,
      user: {
        id: users.id,
        name: users.name,
        avatar: users.avatar,
      },
    })
    .from(messages)
    .innerJoin(users, eq(messages.userId, users.id))
    .where(and(...conditions));

  return NextResponse.json({ messages: result });
}
