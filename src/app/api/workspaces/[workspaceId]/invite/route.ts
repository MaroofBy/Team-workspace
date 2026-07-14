import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { workspaceInvites, workspaceMembers, workspaces, users, notifications } from "@/db/schema";
import { eq, and } from "drizzle-orm";
import { getSession } from "@/lib/auth";
import { v4 as uuidv4 } from "uuid";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId } = await params;
  const { email } = await req.json();

  if (!email) return NextResponse.json({ error: "Email required" }, { status: 400 });

  // Check inviter is a member
  const [member] = await db
    .select()
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, session.userId)));

  if (!member) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const [workspace] = await db.select().from(workspaces).where(eq(workspaces.id, workspaceId));
  if (!workspace) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });

  // Check if user is already a member
  const [invitedUser] = await db.select().from(users).where(eq(users.email, email)).limit(1);

  if (invitedUser) {
    const [alreadyMember] = await db
      .select()
      .from(workspaceMembers)
      .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, invitedUser.id)));

    if (alreadyMember) {
      return NextResponse.json({ error: "User is already a member" }, { status: 409 });
    }
  }

  const token = uuidv4();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const [invite] = await db
    .insert(workspaceInvites)
    .values({
      workspaceId,
      invitedByUserId: session.userId,
      invitedEmail: email,
      token,
      expiresAt,
    })
    .returning();

  // Notify the invited user if they have an account
  if (invitedUser) {
    await db.insert(notifications).values({
      userId: invitedUser.id,
      workspaceId,
      type: "invite",
      title: "Workspace Invitation",
      body: `${session.name} invited you to join "${workspace.name}"`,
      link: `/invite/${token}`,
    });
  }

  const inviteLink = `/invite/${token}`;

  return NextResponse.json({ invite, inviteLink, token });
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId } = await params;

  const invites = await db
    .select({
      id: workspaceInvites.id,
      invitedEmail: workspaceInvites.invitedEmail,
      status: workspaceInvites.status,
      createdAt: workspaceInvites.createdAt,
      expiresAt: workspaceInvites.expiresAt,
      token: workspaceInvites.token,
    })
    .from(workspaceInvites)
    .where(eq(workspaceInvites.workspaceId, workspaceId));

  return NextResponse.json({ invites });
}
