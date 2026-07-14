import { getSession } from "@/lib/auth";
import { redirect } from "next/navigation";
import Link from "next/link";

export default async function HomePage() {
  const session = await getSession();
  if (session) redirect("/dashboard");

  return (
    <div
      style={{
        minHeight: "100vh",
        overflow: "auto",
        background: "linear-gradient(135deg, #0a0a0f 0%, #0f0f1a 50%, #0a0a0f 100%)",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {/* Animated background orbs */}
      <div
        style={{
          position: "fixed",
          inset: 0,
          overflow: "hidden",
          pointerEvents: "none",
          zIndex: 0,
        }}
      >
        <div
          style={{
            position: "absolute",
            top: "-20%",
            left: "-10%",
            width: 600,
            height: 600,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(99,102,241,0.15) 0%, transparent 70%)",
            filter: "blur(40px)",
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: "-20%",
            right: "-10%",
            width: 500,
            height: 500,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(168,85,247,0.12) 0%, transparent 70%)",
            filter: "blur(40px)",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: "40%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            width: 800,
            height: 800,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(236,72,153,0.06) 0%, transparent 70%)",
            filter: "blur(60px)",
          }}
        />
      </div>

      {/* Navbar */}
      <nav
        style={{
          position: "relative",
          zIndex: 10,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "20px 48px",
          borderBottom: "1px solid rgba(255,255,255,0.06)",
          backdropFilter: "blur(20px)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background: "linear-gradient(135deg, #6366f1, #a855f7)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 18,
            }}
          >
            🚀
          </div>
          <span
            style={{ fontSize: 20, fontWeight: 800, color: "#f0f0ff", letterSpacing: "-0.5px" }}
          >
            TeamSpace
          </span>
        </div>
        <div style={{ display: "flex", gap: 12 }}>
          <Link href="/login">
            <button className="btn-ghost">Sign in</button>
          </Link>
          <Link href="/register">
            <button className="btn-primary">Get Started Free</button>
          </Link>
        </div>
      </nav>

      {/* Hero */}
      <main
        style={{
          position: "relative",
          zIndex: 10,
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "80px 24px",
          textAlign: "center",
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            background: "rgba(99,102,241,0.12)",
            border: "1px solid rgba(99,102,241,0.3)",
            borderRadius: 100,
            padding: "6px 16px",
            marginBottom: 32,
          }}
        >
          <span style={{ fontSize: 12, color: "#6366f1", fontWeight: 600 }}>✨ Now with Real-Time Collaboration</span>
        </div>

        <h1
          style={{
            fontSize: "clamp(40px, 7vw, 80px)",
            fontWeight: 800,
            lineHeight: 1.1,
            letterSpacing: "-2px",
            marginBottom: 24,
            maxWidth: 800,
          }}
        >
          <span style={{ color: "#f0f0ff" }}>Your team,</span>
          <br />
          <span
            style={{
              background: "linear-gradient(135deg, #6366f1, #a855f7, #ec4899)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}
          >
            supercharged.
          </span>
        </h1>

        <p
          style={{
            fontSize: 18,
            color: "#9898b0",
            maxWidth: 560,
            lineHeight: 1.7,
            marginBottom: 40,
          }}
        >
          Real-time chat, Kanban tasks, rich documents, file sharing, team invites — everything your team needs in one beautiful workspace.
        </p>

        <div style={{ display: "flex", gap: 16, flexWrap: "wrap", justifyContent: "center", marginBottom: 80 }}>
          <Link href="/register">
            <button
              className="btn-primary"
              style={{ fontSize: 16, padding: "14px 32px" }}
            >
              Start for free →
            </button>
          </Link>
          <Link href="/login">
            <button
              className="btn-ghost"
              style={{ fontSize: 16, padding: "14px 32px" }}
            >
              Sign in
            </button>
          </Link>
        </div>

        {/* Feature grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
            gap: 16,
            maxWidth: 900,
            width: "100%",
          }}
        >
          {[
            { icon: "💬", title: "Real-Time Chat", desc: "Channel-based messaging with @mentions" },
            { icon: "✅", title: "Kanban Tasks", desc: "Drag-friendly task management with priorities" },
            { icon: "📄", title: "Documents", desc: "Rich text editor for team docs & wikis" },
            { icon: "📁", title: "File Sharing", desc: "Share and manage files across your team" },
            { icon: "🔔", title: "Notifications", desc: "Smart alerts for mentions, tasks, invites" },
            { icon: "🔗", title: "Invite System", desc: "Invite teammates via email with token links" },
          ].map((f) => (
            <div
  key={f.title}
  className="feature-card"
  style={{
    background: "rgba(255,255,255,0.03)",
    border: "1px solid rgba(255,255,255,0.06)",
    borderRadius: 14,
    padding: "20px",
    textAlign: "left",
    transition: "all 0.2s ease",
    cursor: "default",
  }}
>
              <div style={{ fontSize: 28, marginBottom: 10 }}>{f.icon}</div>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#f0f0ff", marginBottom: 4 }}>{f.title}</div>
              <div style={{ fontSize: 13, color: "#9898b0" }}>{f.desc}</div>
            </div>
          ))}
        </div>
      </main>

      {/* Footer */}
      <footer
        style={{
          position: "relative",
          zIndex: 10,
          padding: "24px 48px",
          borderTop: "1px solid rgba(255,255,255,0.06)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          color: "#5a5a72",
          fontSize: 13,
        }}
      >
        <span>© 2024 TeamSpace. Built with Next.js + PostgreSQL.</span>
        <span>Stack: Next.js 16 · Drizzle ORM · PostgreSQL · TypeScript</span>
      </footer>
    </div>
  );
}
