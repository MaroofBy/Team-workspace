import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { messages, workspaceMembers, users, notifications, workspaceInvites } from "@/db/schema";
import { eq, and, desc } from "drizzle-orm";
import { getSession } from "@/lib/auth";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string; channelId: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId, channelId } = await params;
  const url = new URL(req.url);
  const limit = parseInt(url.searchParams.get("limit") || "50");

  const [member] = await db
    .select()
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, session.userId)));

  if (!member) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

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
    .where(eq(messages.channelId, channelId))
    .orderBy(desc(messages.createdAt))
    .limit(limit);

  return NextResponse.json({ messages: result.reverse() });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string; channelId: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId, channelId } = await params;
  const { content } = await req.json();

  if (!content?.trim()) return NextResponse.json({ error: "Content required" }, { status: 400 });

  const [member] = await db
    .select()
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, session.userId)));

  if (!member) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const [message] = await db
    .insert(messages)
    .values({ channelId, userId: session.userId, content: content.trim() })
    .returning();

  // Fetch user info to return
  const [user] = await db.select({ id: users.id, name: users.name, avatar: users.avatar })
    .from(users).where(eq(users.id, session.userId));

  // Check for @mentions
  const mentionRegex = /@(\w+)/g;
  const mentionedNames = [...content.matchAll(mentionRegex)].map((m) => m[1]);

  if (mentionedNames.length > 0) {
    const allMembers = await db
      .select({ userId: workspaceMembers.userId, name: users.name })
      .from(workspaceMembers)
      .innerJoin(users, eq(workspaceMembers.userId, users.id))
      .where(eq(workspaceMembers.workspaceId, workspaceId));

    for (const mentioned of allMembers) {
      if (mentionedNames.some((n) => mentioned.name.toLowerCase().includes(n.toLowerCase())) && mentioned.userId !== session.userId) {
        await db.insert(notifications).values({
          userId: mentioned.userId,
          workspaceId,
          type: "mention",
          title: "You were mentioned",
          body: `${session.name} mentioned you: "${content.slice(0, 80)}"`,
          link: `/dashboard/${workspaceId}`,
        });
      }
    }
  }

  return NextResponse.json({ message: { ...message, user } });
}
