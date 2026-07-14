"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { useRouter } from "next/navigation";
import { formatDate, formatFileSize, getInitials, generateColor } from "@/lib/utils";

// ─── Types ────────────────────────────────────────────────────────────────────
interface User { id: string; name: string; email: string; avatar?: string | null; bio?: string | null }
interface Workspace { id: string; name: string; icon: string; color: string; role: string }
interface Channel { id: string; name: string; description?: string; isPrivate: boolean }
interface Message { id: string; content: string; isEdited: boolean; createdAt: string; user: { id: string; name: string; avatar?: string | null } }
interface Task { id: string; title: string; description?: string; status: "todo" | "in_progress" | "done"; priority: "low" | "medium" | "high"; dueDate?: string | null; assignedTo?: { id: string; name: string; avatar?: string | null } | null; createdAt: string }
interface Document { id: string; title: string; emoji: string; content: string; createdAt: string; updatedAt: string; createdBy: { id: string; name: string } }
interface FileItem { id: string; name: string; size: number; mimeType: string; url: string; createdAt: string; uploadedBy: { id: string; name: string } }
interface Notification { id: string; type: string; title: string; body: string; isRead: boolean; link?: string; createdAt: string }
interface Member { id: string; role: string; joinedAt: string; user: { id: string; name: string; email: string; avatar?: string | null } }
interface Invite { id: string; invitedEmail: string; status: string; createdAt: string; expiresAt: string; token: string }

type Tab = "chat" | "tasks" | "docs" | "files" | "members" | "settings";

interface Props {
  user: User;
  initialWorkspaces: Workspace[];
}

// ─── Avatar Component ─────────────────────────────────────────────────────────
function Avatar({ name, avatar, size = 32 }: { name: string; avatar?: string | null; size?: number }) {
  const color = generateColor(name);
  if (avatar && !avatar.startsWith("data:")) {
    return <img src={avatar} alt={name} style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover" }} />;
  }
  return (
    <div style={{ width: size, height: size, borderRadius: "50%", background: color, display: "flex", alignItems: "center", justifyContent: "center", fontSize: size * 0.38, fontWeight: 700, color: "white", flexShrink: 0 }}>
      {getInitials(name)}
    </div>
  );
}

// ─── Modal Component ──────────────────────────────────────────────────────────
function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  if (!open) return null;
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
          <h3 style={{ fontSize: 18, fontWeight: 700, color: "var(--text-primary)" }}>{title}</h3>
          <button onClick={onClose} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 20, lineHeight: 1 }}>×</button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ─── Main Dashboard ───────────────────────────────────────────────────────────
export default function DashboardClient({ user, initialWorkspaces }: Props) {
  const router = useRouter();
  const [workspaces, setWorkspaces] = useState<Workspace[]>(initialWorkspaces);
  const [activeWorkspace, setActiveWorkspace] = useState<Workspace | null>(initialWorkspaces[0] || null);
  const [activeTab, setActiveTab] = useState<Tab>("chat");
  const [channels, setChannels] = useState<Channel[]>([]);
  const [activeChannel, setActiveChannel] = useState<Channel | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [docs, setDocs] = useState<Document[]>([]);
  const [activeDoc, setActiveDoc] = useState<Document | null>(null);
  const [files, setFiles] = useState<FileItem[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [currentUser, setCurrentUser] = useState<User>(user);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  // Modals
  const [showCreateWs, setShowCreateWs] = useState(false);
  const [showCreateChannel, setShowCreateChannel] = useState(false);
  const [showCreateTask, setShowCreateTask] = useState(false);
  const [showCreateDoc, setShowCreateDoc] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [showProfile, setShowProfile] = useState(false);

  const lastMessageTime = useRef<string | null>(null);
  const pollInterval = useRef<ReturnType<typeof setInterval> | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // ── Load workspace data ──────────────────────────────────────────────────────
  const loadChannels = useCallback(async (wsId: string) => {
    const res = await fetch(`/api/workspaces/${wsId}/channels`);
    if (!res.ok) return;
    const data = await res.json();
    setChannels(data.channels || []);
    if (data.channels?.length > 0) setActiveChannel(data.channels[0]);
  }, []);

  const loadMessages = useCallback(async (wsId: string, chId: string) => {
    const res = await fetch(`/api/workspaces/${wsId}/channels/${chId}/messages?limit=100`);
    if (!res.ok) return;
    const data = await res.json();
    setMessages(data.messages || []);
    if (data.messages?.length > 0) lastMessageTime.current = data.messages[data.messages.length - 1].createdAt;
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
  }, []);

  const pollMessages = useCallback(async (wsId: string, chId: string) => {
    if (!lastMessageTime.current) return;
    const res = await fetch(`/api/workspaces/${wsId}/channels/${chId}/messages/poll?since=${encodeURIComponent(lastMessageTime.current)}`);
    if (!res.ok) return;
    const data = await res.json();
    if (data.messages?.length > 0) {
      setMessages((prev) => {
        const ids = new Set(prev.map((m) => m.id));
        const newMsgs = data.messages.filter((m: Message) => !ids.has(m.id));
        if (newMsgs.length === 0) return prev;
        lastMessageTime.current = newMsgs[newMsgs.length - 1].createdAt;
        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
        return [...prev, ...newMsgs];
      });
    }
  }, []);

  const loadTasks = useCallback(async (wsId: string) => {
    const res = await fetch(`/api/workspaces/${wsId}/tasks`);
    if (!res.ok) return;
    const data = await res.json();
    setTasks(data.tasks || []);
  }, []);

  const loadDocs = useCallback(async (wsId: string) => {
    const res = await fetch(`/api/workspaces/${wsId}/documents`);
    if (!res.ok) return;
    const data = await res.json();
    setDocs(data.documents || []);
  }, []);

  const loadFiles = useCallback(async (wsId: string) => {
    const res = await fetch(`/api/workspaces/${wsId}/files`);
    if (!res.ok) return;
    const data = await res.json();
    setFiles(data.files || []);
  }, []);

  const loadNotifications = useCallback(async () => {
    const res = await fetch("/api/notifications");
    if (!res.ok) return;
    const data = await res.json();
    setNotifications(data.notifications || []);
  }, []);

  const loadMembers = useCallback(async (wsId: string) => {
    const res = await fetch(`/api/workspaces/${wsId}`);
    if (!res.ok) return;
    const data = await res.json();
    setMembers(data.members || []);
  }, []);

  const loadInvites = useCallback(async (wsId: string) => {
    const res = await fetch(`/api/workspaces/${wsId}/invite`);
    if (!res.ok) return;
    const data = await res.json();
    setInvites(data.invites || []);
  }, []);

  // On workspace change
  useEffect(() => {
    if (!activeWorkspace) return;
    setMessages([]); setActiveChannel(null); setTasks([]); setDocs([]); setFiles([]); setActiveDoc(null);
    loadChannels(activeWorkspace.id);
    loadTasks(activeWorkspace.id);
    loadDocs(activeWorkspace.id);
    loadFiles(activeWorkspace.id);
    loadMembers(activeWorkspace.id);
    loadInvites(activeWorkspace.id);
  }, [activeWorkspace?.id]);

  // On channel change
  useEffect(() => {
    if (!activeWorkspace || !activeChannel) return;
    lastMessageTime.current = null;
    loadMessages(activeWorkspace.id, activeChannel.id);
    if (pollInterval.current) clearInterval(pollInterval.current);
    pollInterval.current = setInterval(() => {
      pollMessages(activeWorkspace.id, activeChannel.id);
    }, 2000);
    return () => { if (pollInterval.current) clearInterval(pollInterval.current); };
  }, [activeChannel?.id, activeWorkspace?.id]);

  // Load notifications
  useEffect(() => {
    loadNotifications();
    const interval = setInterval(loadNotifications, 10000);
    return () => clearInterval(interval);
  }, []);

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
  }

  // ── Send message ─────────────────────────────────────────────────────────────
  const [msgInput, setMsgInput] = useState("");
  const [sendingMsg, setSendingMsg] = useState(false);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!msgInput.trim() || !activeWorkspace || !activeChannel) return;
    setSendingMsg(true);
    const content = msgInput;
    setMsgInput("");
    try {
      const res = await fetch(`/api/workspaces/${activeWorkspace.id}/channels/${activeChannel.id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content }),
      });
      if (res.ok) {
        const data = await res.json();
        setMessages((prev) => {
          const ids = new Set(prev.map((m) => m.id));
          if (ids.has(data.message.id)) return prev;
          lastMessageTime.current = data.message.createdAt;
          return [...prev, data.message];
        });
        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
      }
    } finally {
      setSendingMsg(false);
    }
  }

  // ── Create workspace ─────────────────────────────────────────────────────────
  const [wsForm, setWsForm] = useState({ name: "", description: "", icon: "🏢", color: "#6366f1" });
  async function createWorkspace(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/workspaces", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(wsForm) });
    if (!res.ok) return;
    const data = await res.json();
    const newWs = { ...data.workspace, role: "owner" };
    setWorkspaces((p) => [...p, newWs]);
    setActiveWorkspace(newWs);
    setShowCreateWs(false);
    setWsForm({ name: "", description: "", icon: "🏢", color: "#6366f1" });
  }

  // ── Create channel ───────────────────────────────────────────────────────────
  const [chForm, setChForm] = useState({ name: "", description: "" });
  async function createChannel(e: React.FormEvent) {
    e.preventDefault();
    if (!activeWorkspace) return;
    const res = await fetch(`/api/workspaces/${activeWorkspace.id}/channels`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(chForm) });
    if (!res.ok) return;
    const data = await res.json();
    setChannels((p) => [...p, data.channel]);
    setActiveChannel(data.channel);
    setShowCreateChannel(false);
    setChForm({ name: "", description: "" });
  }

  // ── Create task ──────────────────────────────────────────────────────────────
  const [taskForm, setTaskForm] = useState({ title: "", description: "", priority: "medium" as Task["priority"], assignedToUserId: "", dueDate: "" });
  async function createTask(e: React.FormEvent) {
    e.preventDefault();
    if (!activeWorkspace) return;
    const res = await fetch(`/api/workspaces/${activeWorkspace.id}/tasks`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...taskForm, assignedToUserId: taskForm.assignedToUserId || null }),
    });
    if (!res.ok) return;
    const data = await res.json();
    setTasks((p) => [...p, data.task]);
    setShowCreateTask(false);
    setTaskForm({ title: "", description: "", priority: "medium", assignedToUserId: "", dueDate: "" });
  }

  async function updateTaskStatus(taskId: string, status: Task["status"]) {
    if (!activeWorkspace) return;
    const res = await fetch(`/api/workspaces/${activeWorkspace.id}/tasks/${taskId}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status }),
    });
    if (res.ok) setTasks((p) => p.map((t) => t.id === taskId ? { ...t, status } : t));
  }

  async function deleteTask(taskId: string) {
    if (!activeWorkspace) return;
    await fetch(`/api/workspaces/${activeWorkspace.id}/tasks/${taskId}`, { method: "DELETE" });
    setTasks((p) => p.filter((t) => t.id !== taskId));
  }

  // ── Create document ──────────────────────────────────────────────────────────
  const [docForm, setDocForm] = useState({ title: "", emoji: "📄" });
  async function createDoc(e: React.FormEvent) {
    e.preventDefault();
    if (!activeWorkspace) return;
    const res = await fetch(`/api/workspaces/${activeWorkspace.id}/documents`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(docForm),
    });
    if (!res.ok) return;
    const data = await res.json();
    setDocs((p) => [...p, { ...data.document, createdBy: { id: user.id, name: user.name } }]);
    setActiveDoc({ ...data.document, createdBy: { id: user.id, name: user.name } });
    setShowCreateDoc(false);
    setDocForm({ title: "", emoji: "📄" });
  }

  const [docSaving, setDocSaving] = useState(false);
  const docSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function saveDoc(docId: string, content: string) {
    if (!activeWorkspace) return;
    setDocSaving(true);
    await fetch(`/api/workspaces/${activeWorkspace.id}/documents/${docId}`, {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ content }),
    });
    setDocSaving(false);
    setDocs((p) => p.map((d) => d.id === docId ? { ...d, content } : d));
  }

  async function deleteDoc(docId: string) {
    if (!activeWorkspace) return;
    await fetch(`/api/workspaces/${activeWorkspace.id}/documents/${docId}`, { method: "DELETE" });
    setDocs((p) => p.filter((d) => d.id !== docId));
    if (activeDoc?.id === docId) setActiveDoc(null);
  }

  // ── File upload ──────────────────────────────────────────────────────────────
  const [uploadingFile, setUploadingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFileUpload(file: File) {
    if (!activeWorkspace) return;
    setUploadingFile(true);
    const formData = new FormData();
    formData.append("file", file);
    try {
      const res = await fetch(`/api/workspaces/${activeWorkspace.id}/files`, { method: "POST", body: formData });
      if (res.ok) {
        const data = await res.json();
        setFiles((p) => [...p, { ...data.file, uploadedBy: { id: user.id, name: user.name } }]);
      }
    } finally {
      setUploadingFile(false);
    }
  }

  async function deleteFile(fileId: string) {
    if (!activeWorkspace) return;
    await fetch(`/api/workspaces/${activeWorkspace.id}/files/${fileId}`, { method: "DELETE" });
    setFiles((p) => p.filter((f) => f.id !== fileId));
  }

  // ── Invite ───────────────────────────────────────────────────────────────────
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteResult, setInviteResult] = useState<{ link: string; token: string } | null>(null);
  const [inviteError, setInviteError] = useState("");

  async function sendInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!activeWorkspace) return;
    setInviteError("");
    const res = await fetch(`/api/workspaces/${activeWorkspace.id}/invite`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: inviteEmail }),
    });
    const data = await res.json();
    if (!res.ok) { setInviteError(data.error); return; }
    setInviteResult({ link: `${window.location.origin}${data.inviteLink}`, token: data.token });
    setInviteEmail("");
    loadInvites(activeWorkspace.id);
  }

  // ── Profile update ───────────────────────────────────────────────────────────
  const [profileForm, setProfileForm] = useState({ name: user.name, bio: user.bio || "" });
  async function updateProfile(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/auth/me", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(profileForm) });
    if (res.ok) {
      const data = await res.json();
      setCurrentUser({ ...currentUser, ...data.user });
      setShowProfile(false);
    }
  }

  // ── Mark notifications read ──────────────────────────────────────────────────
  async function markAllRead() {
    await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ all: true }) });
    setNotifications((p) => p.map((n) => ({ ...n, isRead: true })));
  }

  // ── File type icon ───────────────────────────────────────────────────────────
  function fileIcon(mime: string) {
    if (mime.startsWith("image/")) return "🖼️";
    if (mime.startsWith("video/")) return "🎬";
    if (mime.includes("pdf")) return "📕";
    if (mime.includes("word") || mime.includes("document")) return "📝";
    if (mime.includes("sheet") || mime.includes("excel")) return "📊";
    if (mime.includes("zip") || mime.includes("archive")) return "📦";
    return "📄";
  }

  const EMOJIS = ["📄", "📝", "📋", "📊", "🗒️", "💡", "🚀", "🎯", "⭐", "🔥", "✅", "📌"];
  const WS_ICONS = ["🚀", "🏢", "💼", "🎯", "🔥", "⚡", "🌟", "🛠️", "🎨", "📱"];
  const COLORS = ["#6366f1", "#8b5cf6", "#ec4899", "#f43f5e", "#f97316", "#eab308", "#22c55e", "#14b8a6", "#3b82f6"];

  // ── Kanban board ─────────────────────────────────────────────────────────────
  const columns: { key: Task["status"]; label: string; color: string; emoji: string }[] = [
    { key: "todo", label: "To Do", color: "#9898b0", emoji: "📋" },
    { key: "in_progress", label: "In Progress", color: "#6366f1", emoji: "⚡" },
    { key: "done", label: "Done", color: "#22c55e", emoji: "✅" },
  ];

  // ─── RENDER ──────────────────────────────────────────────────────────────────
  return (
    <div style={{ display: "flex", height: "100vh", overflow: "hidden", background: "var(--bg-primary)" }}>

      {/* ── Workspace sidebar ── */}
      <div style={{ width: 64, background: "var(--bg-secondary)", borderRight: "1px solid var(--border)", display: "flex", flexDirection: "column", alignItems: "center", padding: "12px 0", gap: 8, flexShrink: 0 }}>
        {workspaces.map((ws) => (
          <div
            key={ws.id}
            onClick={() => setActiveWorkspace(ws)}
            className="tooltip"
            data-tip={ws.name}
            style={{ width: 44, height: 44, borderRadius: activeWorkspace?.id === ws.id ? 14 : 22, background: activeWorkspace?.id === ws.id ? ws.color : "var(--bg-tertiary)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, cursor: "pointer", transition: "all 0.2s ease", border: activeWorkspace?.id === ws.id ? `2px solid ${ws.color}` : "2px solid transparent", boxShadow: activeWorkspace?.id === ws.id ? `0 0 16px ${ws.color}50` : "none" }}
          >
            {ws.icon}
          </div>
        ))}
        <div style={{ width: 44, height: 1, background: "var(--border)", margin: "4px 0" }} />
        <button
          onClick={() => setShowCreateWs(true)}
          className="tooltip" data-tip="New workspace"
          style={{ width: 44, height: 44, borderRadius: 22, background: "var(--bg-tertiary)", border: "2px dashed var(--border)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 20, cursor: "pointer", color: "var(--text-muted)", transition: "all 0.2s ease" }}
        >
          +
        </button>
        {/* Bottom: avatar + notifications */}
        <div style={{ flex: 1 }} />
        <div style={{ position: "relative" }}>
          <button
            onClick={() => { setNotifOpen(!notifOpen); if (!notifOpen) setNotifOpen(true); }}
            className="tooltip" data-tip="Notifications"
            style={{ width: 44, height: 44, borderRadius: 22, background: "var(--bg-tertiary)", border: "none", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, cursor: "pointer", position: "relative" }}
          >
            🔔
            {unreadCount > 0 && <span className="badge" style={{ position: "absolute", top: 0, right: 0, fontSize: 9, padding: "1px 5px", minWidth: 16 }}>{unreadCount > 9 ? "9+" : unreadCount}</span>}
          </button>
        </div>
        <button
          onClick={() => setShowProfile(true)}
          className="tooltip" data-tip="Profile"
          style={{ background: "none", border: "none", cursor: "pointer", padding: 0 }}
        >
          <Avatar name={currentUser.name} avatar={currentUser.avatar} size={40} />
        </button>
      </div>

      {/* ── Channel/nav sidebar ── */}
      {!sidebarCollapsed && activeWorkspace && (
        <div style={{ width: 240, background: "var(--bg-secondary)", borderRight: "1px solid var(--border)", display: "flex", flexDirection: "column", flexShrink: 0 }}>
          {/* Workspace header */}
          <div style={{ padding: "16px 16px 12px", borderBottom: "1px solid var(--border)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
              <div style={{ width: 32, height: 32, borderRadius: 10, background: activeWorkspace.color, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>{activeWorkspace.icon}</div>
              <div style={{ flex: 1, overflow: "hidden" }}>
                <div style={{ fontWeight: 700, fontSize: 14, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{activeWorkspace.name}</div>
                <div style={{ fontSize: 11, color: "var(--text-muted)", textTransform: "capitalize" }}>{activeWorkspace.role}</div>
              </div>
            </div>
            {/* Tabs */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
              {([["chat", "💬"], ["tasks", "✅"], ["docs", "📄"], ["files", "📁"], ["members", "👥"], ["settings", "⚙️"]] as [Tab, string][]).map(([tab, icon]) => (
                <button key={tab} onClick={() => setActiveTab(tab)} style={{ background: activeTab === tab ? "var(--accent-light)" : "transparent", border: "none", borderRadius: 6, padding: "5px 6px", cursor: "pointer", fontSize: 11, color: activeTab === tab ? "var(--accent)" : "var(--text-muted)", fontWeight: activeTab === tab ? 700 : 500, display: "flex", alignItems: "center", gap: 4, transition: "all 0.15s" }}>
                  <span>{icon}</span>
                  <span style={{ textTransform: "capitalize" }}>{tab}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Channel list (only for chat tab) */}
          {activeTab === "chat" && (
            <div style={{ flex: 1, overflow: "auto", padding: "8px 0" }}>
              <div style={{ padding: "6px 16px 4px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{ fontSize: 11, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.5px" }}>Channels</span>
                <button onClick={() => setShowCreateChannel(true)} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 16, lineHeight: 1, padding: "0 2px" }}>+</button>
              </div>
              {channels.map((ch) => (
                <div key={ch.id} onClick={() => setActiveChannel(ch)} className="nav-item" style={{ margin: "1px 8px", borderRadius: 6, color: activeChannel?.id === ch.id ? "var(--accent)" : "var(--text-secondary)", background: activeChannel?.id === ch.id ? "var(--accent-light)" : "transparent" }}>
                  <span style={{ fontSize: 14 }}>{ch.isPrivate ? "🔒" : "#"}</span>
                  <span style={{ fontSize: 13, flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{ch.name}</span>
                </div>
              ))}
            </div>
          )}

          {/* Bottom actions */}
          <div style={{ padding: "12px", borderTop: "1px solid var(--border)", display: "flex", gap: 8 }}>
            <button onClick={() => setShowInvite(true)} className="btn-primary" style={{ flex: 1, padding: "8px", fontSize: 12 }}>
              + Invite
            </button>
            <button onClick={logout} style={{ background: "none", border: "1px solid var(--border)", borderRadius: 8, padding: "8px 10px", color: "var(--text-muted)", cursor: "pointer", fontSize: 13 }}>
              ↩
            </button>
          </div>
        </div>
      )}

      {/* ── Main content ── */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0 }}>

        {/* Topbar */}
        <div style={{ height: 56, background: "var(--bg-secondary)", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", padding: "0 20px", gap: 16, flexShrink: 0 }}>
          <button onClick={() => setSidebarCollapsed(!sidebarCollapsed)} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 20, padding: "4px 6px" }}>
            {sidebarCollapsed ? "☰" : "←"}
          </button>
          <div style={{ flex: 1 }}>
            {activeTab === "chat" && activeChannel && (
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontWeight: 700, color: "var(--text-primary)", fontSize: 15 }}># {activeChannel.name}</span>
                {activeChannel.description && <span style={{ color: "var(--text-muted)", fontSize: 13 }}>— {activeChannel.description}</span>}
              </div>
            )}
            {activeTab === "tasks" && <span style={{ fontWeight: 700, fontSize: 15 }}>✅ Tasks Board</span>}
            {activeTab === "docs" && <span style={{ fontWeight: 700, fontSize: 15 }}>📄 Documents</span>}
            {activeTab === "files" && <span style={{ fontWeight: 700, fontSize: 15 }}>📁 Files</span>}
            {activeTab === "members" && <span style={{ fontWeight: 700, fontSize: 15 }}>👥 Members</span>}
            {activeTab === "settings" && <span style={{ fontWeight: 700, fontSize: 15 }}>⚙️ Settings</span>}
          </div>
          {/* Quick actions */}
          {activeTab === "tasks" && <button className="btn-primary" onClick={() => setShowCreateTask(true)} style={{ fontSize: 13, padding: "6px 14px" }}>+ New Task</button>}
          {activeTab === "docs" && <button className="btn-primary" onClick={() => setShowCreateDoc(true)} style={{ fontSize: 13, padding: "6px 14px" }}>+ New Doc</button>}
          {activeTab === "files" && (
            <>
              <input ref={fileInputRef} type="file" style={{ display: "none" }} onChange={(e) => { if (e.target.files?.[0]) handleFileUpload(e.target.files[0]); }} />
              <button className="btn-primary" onClick={() => fileInputRef.current?.click()} disabled={uploadingFile} style={{ fontSize: 13, padding: "6px 14px" }}>
                {uploadingFile ? "Uploading..." : "+ Upload"}
              </button>
            </>
          )}
          {activeTab === "members" && <button className="btn-primary" onClick={() => setShowInvite(true)} style={{ fontSize: 13, padding: "6px 14px" }}>+ Invite</button>}
        </div>

        {/* Content area */}
        <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>

          {/* ── CHAT ── */}
          {activeTab === "chat" && (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
              <div style={{ flex: 1, overflow: "auto", padding: "16px 20px", display: "flex", flexDirection: "column", gap: 2 }}>
                {messages.length === 0 && (
                  <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, color: "var(--text-muted)" }}>
                    <div style={{ fontSize: 48 }}>💬</div>
                    <div style={{ fontWeight: 600, fontSize: 16, color: "var(--text-secondary)" }}>No messages yet</div>
                    <div style={{ fontSize: 13 }}>Be the first to say something in #{activeChannel?.name}</div>
                  </div>
                )}
                {messages.map((msg, i) => {
                  const isMe = msg.user.id === user.id;
                  const prevMsg = i > 0 ? messages[i - 1] : null;
                  const showAvatar = !prevMsg || prevMsg.user.id !== msg.user.id;
                  const showDate = !prevMsg || new Date(msg.createdAt).toDateString() !== new Date(prevMsg.createdAt).toDateString();
                  return (
                    <div key={msg.id}>
                      {showDate && (
                        <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "12px 0 8px" }}>
                          <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
                          <span style={{ fontSize: 11, color: "var(--text-muted)", fontWeight: 600 }}>{new Date(msg.createdAt).toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}</span>
                          <div style={{ flex: 1, height: 1, background: "var(--border)" }} />
                        </div>
                      )}
                      <div className="message-bubble" style={{ display: "flex", gap: 10, padding: "3px 8px", borderRadius: 8, alignItems: showAvatar ? "flex-start" : "flex-start", marginTop: showAvatar ? 8 : 0 }}>
                        <div style={{ width: 36, flexShrink: 0 }}>
                          {showAvatar && <Avatar name={msg.user.name} avatar={msg.user.avatar} size={36} />}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          {showAvatar && (
                            <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginBottom: 2 }}>
                              <span style={{ fontWeight: 700, fontSize: 14, color: isMe ? "var(--accent)" : "var(--text-primary)" }}>{msg.user.name}</span>
                              <span style={{ fontSize: 11, color: "var(--text-muted)" }}>{formatDate(msg.createdAt)}</span>
                              {msg.isEdited && <span style={{ fontSize: 10, color: "var(--text-muted)" }}>(edited)</span>}
                            </div>
                          )}
                          <div style={{ fontSize: 14, color: "var(--text-primary)", lineHeight: 1.5, wordBreak: "break-word" }}>{msg.content}</div>
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Message input */}
              <div style={{ padding: "12px 20px", borderTop: "1px solid var(--border)" }}>
                <form onSubmit={sendMessage} style={{ display: "flex", gap: 10, alignItems: "center" }}>
                  <div style={{ flex: 1, display: "flex", alignItems: "center", gap: 10, background: "var(--bg-tertiary)", border: "1px solid var(--border)", borderRadius: 12, padding: "10px 16px", transition: "border-color 0.2s" }}>
                    <input
                      value={msgInput}
                      onChange={(e) => setMsgInput(e.target.value)}
                      placeholder={`Message #${activeChannel?.name || "channel"}`}
                      style={{ flex: 1, background: "none", border: "none", outline: "none", color: "var(--text-primary)", fontSize: 14 }}
                      disabled={sendingMsg}
                    />
                  </div>
                  <button type="submit" disabled={sendingMsg || !msgInput.trim()} style={{ width: 44, height: 44, borderRadius: 12, background: "linear-gradient(135deg, #6366f1, #4f52d6)", border: "none", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, opacity: (!msgInput.trim() || sendingMsg) ? 0.5 : 1, transition: "all 0.2s" }}>
                    ↑
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* ── TASKS (Kanban) ── */}
          {activeTab === "tasks" && (
            <div style={{ flex: 1, overflow: "auto", padding: 20 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, minWidth: 720 }}>
                {columns.map((col) => {
                  const colTasks = tasks.filter((t) => t.status === col.key);
                  return (
                    <div key={col.key} style={{ background: "var(--bg-secondary)", border: "1px solid var(--border)", borderRadius: 14, padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={{ fontSize: 16 }}>{col.emoji}</span>
                          <span style={{ fontWeight: 700, fontSize: 14, color: col.color }}>{col.label}</span>
                          <span style={{ background: "var(--bg-tertiary)", borderRadius: 100, padding: "2px 8px", fontSize: 11, color: "var(--text-muted)", fontWeight: 600 }}>{colTasks.length}</span>
                        </div>
                      </div>
                      {colTasks.map((task) => (
                        <div key={task.id} style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 10, padding: 14, display: "flex", flexDirection: "column", gap: 10, transition: "all 0.15s", cursor: "pointer" }}
                          onMouseEnter={(e) => { (e.currentTarget as HTMLDivElement).style.borderColor = "var(--border-light)"; }}
                          onMouseLeave={(e) => { (e.currentTarget as HTMLDivElement).style.borderColor = "var(--border)"; }}
                        >
                          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
                            <span style={{ fontSize: 14, fontWeight: 600, color: "var(--text-primary)", lineHeight: 1.4, flex: 1 }}>{task.title}</span>
                            <button onClick={() => deleteTask(task.id)} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 14, opacity: 0.5, padding: "0 2px", flexShrink: 0 }}>×</button>
                          </div>
                          {task.description && <p style={{ fontSize: 12, color: "var(--text-muted)", lineHeight: 1.5 }}>{task.description}</p>}
                          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                            <span className={`priority-${task.priority}`} style={{ fontSize: 11, fontWeight: 700, padding: "2px 8px", borderRadius: 100, textTransform: "uppercase" }}>{task.priority}</span>
                            {task.assignedTo && <Avatar name={task.assignedTo.name} avatar={task.assignedTo.avatar} size={20} />}
                            {task.dueDate && <span style={{ fontSize: 11, color: "var(--text-muted)" }}>📅 {new Date(task.dueDate).toLocaleDateString()}</span>}
                          </div>
                          <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                            {columns.filter((c) => c.key !== col.key).map((c) => (
                              <button key={c.key} onClick={() => updateTaskStatus(task.id, c.key)} style={{ fontSize: 10, padding: "3px 8px", borderRadius: 6, border: `1px solid ${c.color}30`, color: c.color, background: `${c.color}10`, cursor: "pointer", fontWeight: 600 }}>
                                → {c.label}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}
                      <button onClick={() => setShowCreateTask(true)} style={{ background: "var(--bg-tertiary)", border: "1px dashed var(--border)", borderRadius: 8, padding: "8px", color: "var(--text-muted)", cursor: "pointer", fontSize: 13, textAlign: "center", transition: "all 0.15s" }}>
                        + Add task
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ── DOCUMENTS ── */}
          {activeTab === "docs" && (
            <div style={{ flex: 1, display: "flex", overflow: "hidden" }}>
              {/* Doc list */}
              <div style={{ width: 240, borderRight: "1px solid var(--border)", overflow: "auto", padding: "12px 8px" }}>
                <div style={{ padding: "4px 8px 12px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span style={{ fontSize: 12, fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase", letterSpacing: "0.5px" }}>All Docs</span>
                  <button onClick={() => setShowCreateDoc(true)} style={{ background: "none", border: "none", color: "var(--accent)", cursor: "pointer", fontSize: 16 }}>+</button>
                </div>
                {docs.length === 0 && (
                  <div style={{ textAlign: "center", padding: "32px 16px", color: "var(--text-muted)", fontSize: 13 }}>
                    <div style={{ fontSize: 32, marginBottom: 8 }}>📄</div>
                    No documents yet
                  </div>
                )}
                {docs.map((doc) => (
                  <div key={doc.id} onClick={() => setActiveDoc(doc)} style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", borderRadius: 8, cursor: "pointer", background: activeDoc?.id === doc.id ? "var(--accent-light)" : "transparent", border: "1px solid transparent", borderColor: activeDoc?.id === doc.id ? "rgba(99,102,241,0.2)" : "transparent", transition: "all 0.15s", marginBottom: 2 }}>
                    <span style={{ fontSize: 16 }}>{doc.emoji}</span>
                    <div style={{ flex: 1, overflow: "hidden" }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: activeDoc?.id === doc.id ? "var(--accent)" : "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{doc.title}</div>
                      <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{formatDate(doc.updatedAt)}</div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Doc editor */}
              <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden" }}>
                {activeDoc ? (
                  <>
                    <div style={{ padding: "16px 32px 12px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", gap: 12 }}>
                      <span style={{ fontSize: 28 }}>{activeDoc.emoji}</span>
                      <div style={{ flex: 1 }}>
                        <input
                          value={activeDoc.title}
                          onChange={(e) => setActiveDoc({ ...activeDoc, title: e.target.value })}
                          onBlur={async (e) => {
                            if (!activeWorkspace) return;
                            await fetch(`/api/workspaces/${activeWorkspace.id}/documents/${activeDoc.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: e.target.value }) });
                            setDocs((p) => p.map((d) => d.id === activeDoc.id ? { ...d, title: e.target.value } : d));
                          }}
                          style={{ background: "none", border: "none", outline: "none", fontSize: 22, fontWeight: 800, color: "var(--text-primary)", width: "100%" }}
                        />
                      </div>
                      <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{docSaving ? "Saving..." : `Saved ${formatDate(activeDoc.updatedAt)}`}</span>
                      <button onClick={() => deleteDoc(activeDoc.id)} style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)", borderRadius: 6, padding: "4px 10px", color: "#ef4444", cursor: "pointer", fontSize: 12 }}>Delete</button>
                    </div>
                    <div style={{ flex: 1, overflow: "auto", padding: "24px 48px" }}>
                      <textarea
                        className="doc-editor"
                        value={activeDoc.content}
                        onChange={(e) => {
                          const val = e.target.value;
                          setActiveDoc({ ...activeDoc, content: val });
                          if (docSaveTimer.current) clearTimeout(docSaveTimer.current);
                          docSaveTimer.current = setTimeout(() => saveDoc(activeDoc.id, val), 1500);
                        }}
                        placeholder="Start writing... (supports markdown-like formatting)"
                        style={{ minHeight: "60vh" }}
                      />
                    </div>
                  </>
                ) : (
                  <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, color: "var(--text-muted)" }}>
                    <div style={{ fontSize: 56 }}>📝</div>
                    <div style={{ fontWeight: 600, fontSize: 18, color: "var(--text-secondary)" }}>Select a document or create one</div>
                    <button className="btn-primary" onClick={() => setShowCreateDoc(true)}>+ New Document</button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── FILES ── */}
          {activeTab === "files" && (
            <div style={{ flex: 1, overflow: "auto", padding: 20 }}>
              {/* Drop zone */}
              <div
                className="drop-zone"
                style={{ marginBottom: 20 }}
                onDragOver={(e) => { e.preventDefault(); e.currentTarget.classList.add("dragging"); }}
                onDragLeave={(e) => e.currentTarget.classList.remove("dragging")}
                onDrop={(e) => {
                  e.preventDefault();
                  e.currentTarget.classList.remove("dragging");
                  const file = e.dataTransfer.files[0];
                  if (file) handleFileUpload(file);
                }}
                onClick={() => fileInputRef.current?.click()}
              >
                <div style={{ fontSize: 36, marginBottom: 8 }}>📁</div>
                <div style={{ fontWeight: 600, color: "var(--text-secondary)" }}>{uploadingFile ? "Uploading..." : "Drop files here or click to upload"}</div>
                <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>Max 5MB per file</div>
              </div>

              {/* File grid */}
              {files.length === 0 ? (
                <div style={{ textAlign: "center", padding: 40, color: "var(--text-muted)" }}>No files yet. Upload your first file!</div>
              ) : (
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 12 }}>
                  {files.map((file) => (
                    <div key={file.id} className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ fontSize: 28 }}>{fileIcon(file.mimeType)}</span>
                        <div style={{ flex: 1, overflow: "hidden" }}>
                          <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{file.name}</div>
                          <div style={{ fontSize: 11, color: "var(--text-muted)" }}>{formatFileSize(file.size)}</div>
                        </div>
                      </div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                        <Avatar name={file.uploadedBy.name} size={18} />
                        <span style={{ fontSize: 11, color: "var(--text-muted)", flex: 1 }}>{file.uploadedBy.name}</span>
                        <span style={{ fontSize: 10, color: "var(--text-muted)" }}>{formatDate(file.createdAt)}</span>
                      </div>
                      <div style={{ display: "flex", gap: 6 }}>
                        {file.mimeType.startsWith("image/") ? (
                          <a href={file.url} target="_blank" rel="noreferrer" style={{ flex: 1, textAlign: "center", fontSize: 12, padding: "5px", background: "var(--accent-light)", color: "var(--accent)", borderRadius: 6, textDecoration: "none", fontWeight: 600 }}>View</a>
                        ) : (
                          <a href={file.url} download={file.name} style={{ flex: 1, textAlign: "center", fontSize: 12, padding: "5px", background: "var(--accent-light)", color: "var(--accent)", borderRadius: 6, textDecoration: "none", fontWeight: 600 }}>Download</a>
                        )}
                        <button onClick={() => deleteFile(file.id)} style={{ background: "rgba(239,68,68,0.1)", border: "none", borderRadius: 6, padding: "5px 8px", color: "#ef4444", cursor: "pointer", fontSize: 12 }}>×</button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── MEMBERS ── */}
          {activeTab === "members" && (
            <div style={{ flex: 1, overflow: "auto", padding: 20 }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, maxWidth: 900 }}>
                {/* Members list */}
                <div>
                  <h3 style={{ fontSize: 14, fontWeight: 700, color: "var(--text-secondary)", marginBottom: 12, textTransform: "uppercase", letterSpacing: "0.5px" }}>Team Members ({members.length})</h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {members.map((m) => (
                      <div key={m.id} className="card" style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <Avatar name={m.user.name} avatar={m.user.avatar} size={40} />
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 600, fontSize: 14, color: "var(--text-primary)" }}>{m.user.name}</div>
                          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>{m.user.email}</div>
                        </div>
                        <span style={{ fontSize: 11, padding: "3px 10px", borderRadius: 100, fontWeight: 700, textTransform: "capitalize", background: m.role === "owner" ? "rgba(99,102,241,0.15)" : "var(--bg-tertiary)", color: m.role === "owner" ? "var(--accent)" : "var(--text-secondary)" }}>{m.role}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Invites */}
                <div>
                  <h3 style={{ fontSize: 14, fontWeight: 700, color: "var(--text-secondary)", marginBottom: 12, textTransform: "uppercase", letterSpacing: "0.5px" }}>Pending Invites ({invites.filter((i) => i.status === "pending").length})</h3>
                  <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                    {invites.length === 0 && <div style={{ color: "var(--text-muted)", fontSize: 13 }}>No invites yet</div>}
                    {invites.map((inv) => (
                      <div key={inv.id} className="card" style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <div style={{ width: 36, height: 36, borderRadius: "50%", background: "var(--bg-tertiary)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>✉️</div>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontWeight: 600, fontSize: 13, color: "var(--text-primary)" }}>{inv.invitedEmail}</div>
                          <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Expires {new Date(inv.expiresAt).toLocaleDateString()}</div>
                        </div>
                        <span style={{ fontSize: 11, padding: "3px 10px", borderRadius: 100, fontWeight: 700, textTransform: "capitalize", background: inv.status === "accepted" ? "rgba(34,197,94,0.1)" : inv.status === "pending" ? "rgba(234,179,8,0.1)" : "rgba(239,68,68,0.1)", color: inv.status === "accepted" ? "#22c55e" : inv.status === "pending" ? "#eab308" : "#ef4444" }}>{inv.status}</span>
                      </div>
                    ))}
                  </div>
                  <button className="btn-primary" onClick={() => setShowInvite(true)} style={{ marginTop: 16, width: "100%" }}>+ Send Invite</button>
                </div>
              </div>
            </div>
          )}

          {/* ── SETTINGS ── */}
          {activeTab === "settings" && activeWorkspace && (
            <div style={{ flex: 1, overflow: "auto", padding: 20 }}>
              <div style={{ maxWidth: 600 }}>
                <div className="card" style={{ marginBottom: 16 }}>
                  <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16, color: "var(--text-primary)" }}>Workspace Info</h3>
                  <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap" }}>
                    {WS_ICONS.map((icon) => (
                      <button key={icon} style={{ width: 40, height: 40, borderRadius: 10, background: wsForm.icon === icon ? "var(--accent-light)" : "var(--bg-tertiary)", border: wsForm.icon === icon ? "2px solid var(--accent)" : "2px solid transparent", fontSize: 20, cursor: "pointer" }} onClick={() => setWsForm((p) => ({ ...p, icon }))}>
                        {icon}
                      </button>
                    ))}
                  </div>
                  <div style={{ marginBottom: 12 }}>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>Workspace Color</label>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {COLORS.map((c) => (
                        <button key={c} onClick={() => setWsForm((p) => ({ ...p, color: c }))} style={{ width: 28, height: 28, borderRadius: "50%", background: c, border: wsForm.color === c ? "3px solid white" : "3px solid transparent", cursor: "pointer" }} />
                      ))}
                    </div>
                  </div>
                  <div style={{ marginBottom: 12 }}>
                    <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>Workspace Name</label>
                    <input className="input-base" value={wsForm.name || activeWorkspace.name} onChange={(e) => setWsForm((p) => ({ ...p, name: e.target.value }))} placeholder={activeWorkspace.name} />
                  </div>
                  <button className="btn-primary" onClick={async () => {
                    const res = await fetch(`/api/workspaces/${activeWorkspace.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(wsForm) });
                    if (res.ok) {
                      const data = await res.json();
                      setWorkspaces((p) => p.map((w) => w.id === activeWorkspace.id ? { ...w, ...data.workspace } : w));
                      setActiveWorkspace((p) => p ? { ...p, ...data.workspace } : p);
                    }
                  }}>Save Changes</button>
                </div>

                <div className="card">
                  <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16, color: "var(--text-primary)" }}>Your Profile</h3>
                  <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 16 }}>
                    <Avatar name={currentUser.name} avatar={currentUser.avatar} size={56} />
                    <div>
                      <div style={{ fontWeight: 700, fontSize: 16, color: "var(--text-primary)" }}>{currentUser.name}</div>
                      <div style={{ fontSize: 13, color: "var(--text-muted)" }}>{currentUser.email}</div>
                    </div>
                  </div>
                  <button className="btn-ghost" onClick={() => setShowProfile(true)} style={{ width: "100%" }}>Edit Profile</button>
                </div>
              </div>
            </div>
          )}

          {/* No workspace selected */}
          {!activeWorkspace && (
            <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, color: "var(--text-muted)" }}>
              <div style={{ fontSize: 56 }}>🚀</div>
              <div style={{ fontWeight: 700, fontSize: 20, color: "var(--text-secondary)" }}>No workspace yet</div>
              <div style={{ fontSize: 14 }}>Create your first workspace to get started</div>
              <button className="btn-primary" onClick={() => setShowCreateWs(true)}>+ Create Workspace</button>
            </div>
          )}
        </div>
      </div>

      {/* ── Notification panel ── */}
      {notifOpen && (
        <div style={{ position: "fixed", top: 0, right: 0, width: 380, height: "100vh", background: "var(--bg-card)", borderLeft: "1px solid var(--border)", zIndex: 50, display: "flex", flexDirection: "column", animation: "slideIn 0.3s ease" }}>
          <div style={{ padding: "20px", borderBottom: "1px solid var(--border)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <h3 style={{ fontSize: 16, fontWeight: 700, color: "var(--text-primary)" }}>🔔 Notifications</h3>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={markAllRead} style={{ fontSize: 12, color: "var(--accent)", background: "none", border: "none", cursor: "pointer", fontWeight: 600 }}>Mark all read</button>
              <button onClick={() => setNotifOpen(false)} style={{ background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 20 }}>×</button>
            </div>
          </div>
          <div style={{ flex: 1, overflow: "auto" }}>
            {notifications.length === 0 && (
              <div style={{ padding: 40, textAlign: "center", color: "var(--text-muted)" }}>
                <div style={{ fontSize: 40, marginBottom: 12 }}>🎉</div>
                All caught up!
              </div>
            )}
            {notifications.map((n) => (
              <div key={n.id} style={{ padding: "14px 20px", borderBottom: "1px solid var(--border)", background: n.isRead ? "transparent" : "rgba(99,102,241,0.04)", cursor: "pointer", transition: "background 0.15s" }}
                onClick={async () => {
                  await fetch("/api/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: n.id }) });
                  setNotifications((p) => p.map((x) => x.id === n.id ? { ...x, isRead: true } : x));
                  if (n.link) router.push(n.link);
                  setNotifOpen(false);
                }}
              >
                <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                  <span style={{ fontSize: 20 }}>{n.type === "message" ? "💬" : n.type === "task_assigned" ? "✅" : n.type === "invite" ? "🔗" : n.type === "file_shared" ? "📁" : n.type === "mention" ? "@" : "🔔"}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: 13, color: "var(--text-primary)", marginBottom: 2 }}>{n.title}</div>
                    <div style={{ fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.5 }}>{n.body}</div>
                    <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 4 }}>{formatDate(n.createdAt)}</div>
                  </div>
                  {!n.isRead && <div style={{ width: 8, height: 8, borderRadius: "50%", background: "var(--accent)", flexShrink: 0, marginTop: 4 }} />}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── MODALS ── */}

      {/* Create Workspace */}
      <Modal open={showCreateWs} onClose={() => setShowCreateWs(false)} title="Create Workspace">
        <form onSubmit={createWorkspace} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>Workspace Icon</label>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {WS_ICONS.map((icon) => (
                <button type="button" key={icon} onClick={() => setWsForm((p) => ({ ...p, icon }))} style={{ width: 40, height: 40, borderRadius: 10, background: wsForm.icon === icon ? "var(--accent-light)" : "var(--bg-tertiary)", border: wsForm.icon === icon ? "2px solid var(--accent)" : "2px solid transparent", fontSize: 20, cursor: "pointer" }}>{icon}</button>
              ))}
            </div>
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>Color</label>
            <div style={{ display: "flex", gap: 8 }}>
              {COLORS.map((c) => (
                <button type="button" key={c} onClick={() => setWsForm((p) => ({ ...p, color: c }))} style={{ width: 28, height: 28, borderRadius: "50%", background: c, border: wsForm.color === c ? "3px solid white" : "3px solid transparent", cursor: "pointer" }} />
              ))}
            </div>
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>Name *</label>
            <input className="input-base" value={wsForm.name} onChange={(e) => setWsForm((p) => ({ ...p, name: e.target.value }))} placeholder="My Awesome Team" required />
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>Description</label>
            <input className="input-base" value={wsForm.description} onChange={(e) => setWsForm((p) => ({ ...p, description: e.target.value }))} placeholder="What is this workspace about?" />
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button type="button" className="btn-ghost" onClick={() => setShowCreateWs(false)} style={{ flex: 1 }}>Cancel</button>
            <button type="submit" className="btn-primary" style={{ flex: 1 }}>Create</button>
          </div>
        </form>
      </Modal>

      {/* Create Channel */}
      <Modal open={showCreateChannel} onClose={() => setShowCreateChannel(false)} title="New Channel">
        <form onSubmit={createChannel} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>Channel Name *</label>
            <input className="input-base" value={chForm.name} onChange={(e) => setChForm({ ...chForm, name: e.target.value })} placeholder="e.g. design, backend, marketing" required />
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>Description</label>
            <input className="input-base" value={chForm.description} onChange={(e) => setChForm({ ...chForm, description: e.target.value })} placeholder="What's this channel about?" />
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button type="button" className="btn-ghost" onClick={() => setShowCreateChannel(false)} style={{ flex: 1 }}>Cancel</button>
            <button type="submit" className="btn-primary" style={{ flex: 1 }}>Create</button>
          </div>
        </form>
      </Modal>

      {/* Create Task */}
      <Modal open={showCreateTask} onClose={() => setShowCreateTask(false)} title="New Task">
        <form onSubmit={createTask} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>Title *</label>
            <input className="input-base" value={taskForm.title} onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })} placeholder="Task title..." required />
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>Description</label>
            <textarea className="input-base" value={taskForm.description} onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })} placeholder="Task details..." rows={3} style={{ resize: "vertical" }} />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>Priority</label>
              <select className="input-base" value={taskForm.priority} onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value as Task["priority"] })}>
                <option value="low">🟢 Low</option>
                <option value="medium">🟡 Medium</option>
                <option value="high">🔴 High</option>
              </select>
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>Due Date</label>
              <input className="input-base" type="date" value={taskForm.dueDate} onChange={(e) => setTaskForm({ ...taskForm, dueDate: e.target.value })} />
            </div>
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>Assign to</label>
            <select className="input-base" value={taskForm.assignedToUserId} onChange={(e) => setTaskForm({ ...taskForm, assignedToUserId: e.target.value })}>
              <option value="">Unassigned</option>
              {members.map((m) => (
                <option key={m.user.id} value={m.user.id}>{m.user.name}</option>
              ))}
            </select>
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button type="button" className="btn-ghost" onClick={() => setShowCreateTask(false)} style={{ flex: 1 }}>Cancel</button>
            <button type="submit" className="btn-primary" style={{ flex: 1 }}>Create Task</button>
          </div>
        </form>
      </Modal>

      {/* Create Document */}
      <Modal open={showCreateDoc} onClose={() => setShowCreateDoc(false)} title="New Document">
        <form onSubmit={createDoc} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>Emoji</label>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {EMOJIS.map((e) => (
                <button type="button" key={e} onClick={() => setDocForm((p) => ({ ...p, emoji: e }))} style={{ width: 36, height: 36, borderRadius: 8, background: docForm.emoji === e ? "var(--accent-light)" : "var(--bg-tertiary)", border: docForm.emoji === e ? "2px solid var(--accent)" : "2px solid transparent", fontSize: 18, cursor: "pointer" }}>{e}</button>
              ))}
            </div>
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>Title *</label>
            <input className="input-base" value={docForm.title} onChange={(e) => setDocForm({ ...docForm, title: e.target.value })} placeholder="Document title..." required />
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button type="button" className="btn-ghost" onClick={() => setShowCreateDoc(false)} style={{ flex: 1 }}>Cancel</button>
            <button type="submit" className="btn-primary" style={{ flex: 1 }}>Create</button>
          </div>
        </form>
      </Modal>

      {/* Invite */}
      <Modal open={showInvite} onClose={() => { setShowInvite(false); setInviteResult(null); setInviteError(""); }} title="Invite to Workspace">
        {!inviteResult ? (
          <form onSubmit={sendInvite} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ background: "var(--bg-tertiary)", borderRadius: 10, padding: 14, fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.6 }}>
              📧 Enter the email of the person you want to invite. They&apos;ll receive a unique invite link to join <strong style={{ color: "var(--text-primary)" }}>{activeWorkspace?.name}</strong>.
            </div>
            {inviteError && <div style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)", borderRadius: 8, padding: "10px 14px", color: "#ef4444", fontSize: 14 }}>{inviteError}</div>}
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>Email Address *</label>
              <input className="input-base" type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="teammate@company.com" required />
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <button type="button" className="btn-ghost" onClick={() => { setShowInvite(false); setInviteError(""); }} style={{ flex: 1 }}>Cancel</button>
              <button type="submit" className="btn-primary" style={{ flex: 1 }}>Send Invite</button>
            </div>
          </form>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.3)", borderRadius: 10, padding: 16, textAlign: "center" }}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>🎉</div>
              <div style={{ fontWeight: 700, color: "#22c55e", marginBottom: 4 }}>Invite Created!</div>
              <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>Share this link with your teammate:</div>
            </div>
            <div style={{ background: "var(--bg-tertiary)", borderRadius: 10, padding: 12, wordBreak: "break-all", fontSize: 13, color: "var(--accent)", fontFamily: "monospace", border: "1px solid var(--border)" }}>
              {inviteResult.link}
            </div>
            <button className="btn-primary" onClick={() => { navigator.clipboard.writeText(inviteResult.link); }}>📋 Copy Link</button>
            <button className="btn-ghost" onClick={() => { setInviteResult(null); setInviteEmail(""); }}>Send Another</button>
          </div>
        )}
      </Modal>

      {/* Profile */}
      <Modal open={showProfile} onClose={() => setShowProfile(false)} title="Edit Profile">
        <form onSubmit={updateProfile} style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <Avatar name={currentUser.name} avatar={currentUser.avatar} size={60} />
            <div style={{ fontSize: 13, color: "var(--text-muted)" }}>
              <div style={{ fontWeight: 600, color: "var(--text-primary)", marginBottom: 2 }}>{currentUser.email}</div>
              Profile picture from name initials
            </div>
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>Display Name</label>
            <input className="input-base" value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} required />
          </div>
          <div>
            <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>Bio</label>
            <textarea className="input-base" value={profileForm.bio} onChange={(e) => setProfileForm({ ...profileForm, bio: e.target.value })} placeholder="Tell your team about yourself..." rows={3} style={{ resize: "vertical" }} />
          </div>
          <div style={{ display: "flex", gap: 10 }}>
            <button type="button" className="btn-ghost" onClick={() => setShowProfile(false)} style={{ flex: 1 }}>Cancel</button>
            <button type="submit" className="btn-primary" style={{ flex: 1 }}>Save</button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
