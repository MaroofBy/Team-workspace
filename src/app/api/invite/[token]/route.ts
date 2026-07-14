import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { workspaceInvites, workspaceMembers, workspaces, users, channels, notifications } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getSession } from "@/lib/auth";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const { token } = await params;

  const [invite] = await db
    .select({
      id: workspaceInvites.id,
      status: workspaceInvites.status,
      expiresAt: workspaceInvites.expiresAt,
      invitedEmail: workspaceInvites.invitedEmail,
      workspaceId: workspaceInvites.workspaceId,
    })
    .from(workspaceInvites)
    .where(eq(workspaceInvites.token, token))
    .limit(1);

  if (!invite) return NextResponse.json({ error: "Invalid invite" }, { status: 404 });
  if (invite.status !== "pending") return NextResponse.json({ error: "Invite already used" }, { status: 410 });
  if (new Date(invite.expiresAt) < new Date()) return NextResponse.json({ error: "Invite expired" }, { status: 410 });

  const [workspace] = await db.select().from(workspaces).where(eq(workspaces.id, invite.workspaceId));

  return NextResponse.json({ invite, workspace });
}

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { token } = await params;

  const [invite] = await db
    .select()
    .from(workspaceInvites)
    .where(eq(workspaceInvites.token, token))
    .limit(1);

  if (!invite) return NextResponse.json({ error: "Invalid invite" }, { status: 404 });
  if (invite.status !== "pending") return NextResponse.json({ error: "Invite already used" }, { status: 410 });
  if (new Date(invite.expiresAt) < new Date()) return NextResponse.json({ error: "Invite expired" }, { status: 410 });

  // Check not already a member
  const [existing] = await db
    .select()
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, invite.workspaceId), eq(workspaceMembers.userId, session.userId)));

  if (existing) {
    return NextResponse.json({ error: "Already a member", workspaceId: invite.workspaceId }, { status: 409 });
  }

  await db.insert(workspaceMembers).values({
    workspaceId: invite.workspaceId,
    userId: session.userId,
    role: "member",
  });

  await db
    .update(workspaceInvites)
    .set({ status: "accepted" })
    .where(eq(workspaceInvites.id, invite.id));

  // Notify the inviter
  await db.insert(notifications).values({
    userId: invite.invitedByUserId,
    workspaceId: invite.workspaceId,
    type: "invite",
    title: "Invite Accepted",
    body: `${session.name} accepted your workspace invitation!`,
  });

  return NextResponse.json({ success: true, workspaceId: invite.workspaceId });
}
