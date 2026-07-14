"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

interface Props {
  token: string;
  workspace: { id: string; name: string; icon: string; color: string } | null;
  invite: { status: string; expiresAt: string; invitedEmail: string };
  isExpired: boolean;
  isUsed: boolean;
  isLoggedIn: boolean;
}

export default function InviteClient({ token, workspace, invite, isExpired, isUsed, isLoggedIn }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  async function acceptInvite() {
    if (!isLoggedIn) {
      router.push(`/login?redirect=/invite/${token}`);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/invite/${token}`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        if (data.workspaceId) {
          router.push("/dashboard");
          return;
        }
        setError(data.error);
        return;
      }
      setSuccess(true);
      setTimeout(() => router.push("/dashboard"), 2000);
    } catch {
      setError("Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "var(--bg-primary)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
      }}
    >
      {/* BG */}
      <div style={{ position: "fixed", top: "-30%", left: "-20%", width: 600, height: 600, borderRadius: "50%", background: "radial-gradient(circle, rgba(99,102,241,0.12) 0%, transparent 70%)", filter: "blur(40px)", pointerEvents: "none" }} />
      <div style={{ position: "fixed", bottom: "-20%", right: "-10%", width: 500, height: 500, borderRadius: "50%", background: "radial-gradient(circle, rgba(168,85,247,0.1) 0%, transparent 70%)", filter: "blur(40px)", pointerEvents: "none" }} />

      <div
        style={{
          width: "100%",
          maxWidth: 440,
          background: "var(--bg-card)",
          border: "1px solid var(--border)",
          borderRadius: 20,
          padding: 40,
          animation: "fadeIn 0.4s ease",
          textAlign: "center",
          position: "relative",
          zIndex: 10,
        }}
      >
        {/* Logo */}
        <div style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", width: 48, height: 48, borderRadius: 14, background: "linear-gradient(135deg, #6366f1, #a855f7)", fontSize: 24, marginBottom: 24 }}>
          🚀
        </div>

        {isExpired && (
          <>
            <div style={{ fontSize: 48, marginBottom: 16 }}>⏰</div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: "var(--text-primary)", marginBottom: 8 }}>Invite Expired</h2>
            <p style={{ color: "var(--text-muted)", fontSize: 14 }}>This invite link has expired. Ask your team member to send a new one.</p>
            <Link href="/" style={{ display: "inline-block", marginTop: 24 }}><button className="btn-primary">Go Home</button></Link>
          </>
        )}

        {!isExpired && isUsed && (
          <>
            <div style={{ fontSize: 48, marginBottom: 16 }}>✅</div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: "var(--text-primary)", marginBottom: 8 }}>Already Used</h2>
            <p style={{ color: "var(--text-muted)", fontSize: 14 }}>This invite has already been {invite.status}.</p>
            <Link href="/dashboard" style={{ display: "inline-block", marginTop: 24 }}><button className="btn-primary">Go to Dashboard</button></Link>
          </>
        )}

        {!isExpired && !isUsed && !success && workspace && (
          <>
            <div style={{ fontSize: 56, marginBottom: 8 }}>{workspace.icon}</div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: "var(--text-primary)", marginBottom: 8 }}>
              You&apos;re invited!
            </h2>
            <p style={{ color: "var(--text-secondary)", fontSize: 15, marginBottom: 4 }}>
              Join <strong style={{ color: "var(--text-primary)" }}>{workspace.name}</strong> on TeamSpace
            </p>
            <p style={{ color: "var(--text-muted)", fontSize: 13, marginBottom: 32 }}>
              Invite for: {invite.invitedEmail}
            </p>

            {error && (
              <div style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: 8, padding: "10px 14px", color: "#ef4444", fontSize: 14, marginBottom: 16 }}>
                {error}
              </div>
            )}

            {!isLoggedIn && (
              <div style={{ background: "rgba(99,102,241,0.08)", border: "1px solid rgba(99,102,241,0.2)", borderRadius: 10, padding: 14, marginBottom: 20, fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.6 }}>
                You need to be logged in to accept this invite. We&apos;ll redirect you to sign in and bring you back here.
              </div>
            )}

            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <button
                className="btn-primary"
                onClick={acceptInvite}
                disabled={loading}
                style={{ fontSize: 15, padding: "13px", opacity: loading ? 0.7 : 1 }}
              >
                {loading ? "Joining..." : isLoggedIn ? "Accept & Join Workspace" : "Sign in to Join"}
              </button>
              <Link href="/">
                <button className="btn-ghost" style={{ width: "100%" }}>Decline</button>
              </Link>
            </div>

            <p style={{ color: "var(--text-muted)", fontSize: 12, marginTop: 20 }}>
              Expires: {new Date(invite.expiresAt).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}
            </p>
          </>
        )}

        {success && (
          <>
            <div style={{ fontSize: 56, marginBottom: 16, animation: "float 1s ease-in-out" }}>🎉</div>
            <h2 style={{ fontSize: 22, fontWeight: 800, color: "#22c55e", marginBottom: 8 }}>Welcome aboard!</h2>
            <p style={{ color: "var(--text-secondary)", fontSize: 14 }}>You&apos;ve joined <strong>{workspace?.name}</strong>. Redirecting to your dashboard...</p>
            <div style={{ marginTop: 16, height: 4, background: "var(--bg-tertiary)", borderRadius: 100, overflow: "hidden" }}>
              <div style={{ height: "100%", background: "var(--accent)", borderRadius: 100, animation: "shimmer 2s linear" }} />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
