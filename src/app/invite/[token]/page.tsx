import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { workspaceInvites, workspaces } from "@/db/schema";
import { eq } from "drizzle-orm";
import InviteClient from "./InviteClient";

export default async function InvitePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const session = await getSession();

  const [invite] = await db
    .select()
    .from(workspaceInvites)
    .where(eq(workspaceInvites.token, token))
    .limit(1);

  if (!invite) {
    return (
      <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", background: "var(--bg-primary)" }}>
        <div style={{ textAlign: "center", color: "var(--text-muted)" }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>❌</div>
          <h2 style={{ color: "var(--text-primary)", marginBottom: 8 }}>Invalid Invite</h2>
          <p>This invite link is not valid or has expired.</p>
        </div>
      </div>
    );
  }

  const [workspace] = await db
    .select()
    .from(workspaces)
    .where(eq(workspaces.id, invite.workspaceId));

  const isExpired = new Date(invite.expiresAt) < new Date();
  const isUsed = invite.status !== "pending";

  return (
    <InviteClient
      token={token}
      workspace={workspace ? { id: workspace.id, name: workspace.name, icon: workspace.icon ?? "🚀", color: workspace.color ?? "#6366f1" } : null}
      invite={{ status: invite.status, expiresAt: invite.expiresAt.toISOString(), invitedEmail: invite.invitedEmail }}
      isExpired={isExpired}
      isUsed={isUsed}
      isLoggedIn={!!session}
    />
  );
}
