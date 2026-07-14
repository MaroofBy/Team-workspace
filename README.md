# 🚀 TeamSpace — Real-Time Team Workspace

A production-ready, full-stack team collaboration platform built with **Next.js 16**, **PostgreSQL**, and **Drizzle ORM**. Features real-time chat, Kanban task management, collaborative documents, file sharing, smart notifications, and a complete invite/join system.

[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)](https://nextjs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue?logo=typescript)](https://www.typescriptlang.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-15-blue?logo=postgresql)](https://www.postgresql.org)
[![Drizzle ORM](https://img.shields.io/badge/Drizzle_ORM-0.45-green)](https://orm.drizzle.team)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-cyan?logo=tailwindcss)](https://tailwindcss.com)

---

## ✨ Features

| Feature | Description |
|--------|-------------|
| 💬 **Real-Time Chat** | Channel-based messaging with 2s polling, @mentions, message grouping, and date separators |
| ✅ **Kanban Tasks** | Three-column board (Todo / In Progress / Done) with priorities, due dates, and assignees |
| 📄 **Documents** | Auto-saving rich text editor with emoji icons and per-workspace organization |
| 📁 **File Sharing** | Drag-and-drop upload with file type icons, download/view, team notifications |
| 🔔 **Notifications** | Real-time notification panel for mentions, task assignments, invites, and file shares |
| 🔗 **Invite System** | Email-based invite with a unique token link, 7-day expiry, accept/decline flow |
| 🔐 **Auth** | JWT auth (httpOnly cookie), bcrypt password hashing, session-based API guards |
| 🏢 **Multi-Workspace** | Create and switch between multiple workspaces with custom icons and colors |
| 👥 **Members** | Role-based access (owner / admin / member), member list, pending invite tracking |
| ⚙️ **Settings** | Workspace branding (icon, color, name) and personal profile editing |

---

## 🛠️ Tech Stack

### Backend
- **Next.js 16 App Router** — API Routes + Server Components
- **PostgreSQL** — Primary database (relational, ACID-compliant)
- **Drizzle ORM** — Type-safe ORM with schema-first migrations
- **`jose`** — JWT signing and verification (edge-compatible)
- **`bcryptjs`** — Password hashing (12 rounds)

### Frontend
- **React 19** — UI layer
- **Next.js App Router** — File-based routing
- **Tailwind CSS 4** — Utility-first styling
- Custom CSS variables for the dark design system (no external UI library)

### No External Services Required
> All features work locally. File uploads use base64 data URIs stored in the DB (replace with S3/R2 for production).

---

## 📁 Project Structure

```
src/
├── app/
│   ├── api/
│   │   ├── auth/
│   │   │   ├── login/route.ts
│   │   │   ├── logout/route.ts
│   │   │   ├── me/route.ts
│   │   │   └── register/route.ts
│   │   ├── invite/[token]/route.ts
│   │   ├── notifications/route.ts
│   │   └── workspaces/
│   │       ├── route.ts
│   │       └── [workspaceId]/
│   │           ├── route.ts
│   │           ├── invite/route.ts
│   │           ├── channels/route.ts
│   │           │   └── [channelId]/messages/
│   │           │       ├── route.ts
│   │           │       └── poll/route.ts
│   │           ├── tasks/route.ts
│   │           │   └── [taskId]/route.ts
│   │           ├── documents/route.ts
│   │           │   └── [docId]/route.ts
│   │           └── files/
│   │               ├── route.ts
│   │               └── [fileId]/route.ts
│   ├── dashboard/
│   │   ├── page.tsx            (Server Component — auth guard)
│   │   └── DashboardClient.tsx (Client — full workspace UI)
│   ├── invite/[token]/
│   │   ├── page.tsx
│   │   └── InviteClient.tsx
│   ├── login/page.tsx
│   ├── register/page.tsx
│   ├── page.tsx                (Landing page)
│   ├── layout.tsx
│   └── globals.css
├── db/
│   ├── index.ts                (Drizzle + pg Pool)
│   └── schema.ts               (All table definitions + relations)
└── lib/
    ├── auth.ts                 (JWT sign/verify/session via jose)
    └── utils.ts                (Helpers: formatDate, formatFileSize, etc.)
```

---

## 🗄️ Database Schema

> **Database**: PostgreSQL  
> **ORM**: Drizzle ORM  
> **Connection**: `DATABASE_URL` env variable

### Tables

| Table | Description |
|-------|-------------|
| `users` | Accounts with name, email, bcrypt password hash |
| `workspaces` | Multi-tenant workspaces with icon, color, owner |
| `workspace_members` | Junction: user ↔ workspace with role (owner/admin/member) |
| `workspace_invites` | Email-based invite tokens with status + expiry |
| `channels` | Chat channels per workspace (public/private) |
| `messages` | Channel messages with edit tracking |
| `tasks` | Kanban tasks with status, priority, assignee, due date |
| `documents` | Rich text documents per workspace |
| `files` | File metadata + base64 content (swap URL for S3 in prod) |
| `notifications` | Per-user notification feed with read state |

### Enums
- `workspace_member_role`: `owner`, `admin`, `member`
- `invite_status`: `pending`, `accepted`, `declined`, `expired`
- `task_status`: `todo`, `in_progress`, `done`
- `task_priority`: `low`, `medium`, `high`
- `notification_type`: `message`, `task_assigned`, `invite`, `file_shared`, `doc_updated`, `mention`

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** 18+ 
- **PostgreSQL** 14+

### 1. Clone the repo

```bash
git clone https://github.com/MaroofByteamspace.git
cd teamspace
```

### 2. Install dependencies

```bash
npm install
```

### 3. Set up environment variables

```bash
cp .env.example .env
```

Edit `.env`:

```env
# PostgreSQL connection string
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/teamspace_db

# Optional: override JWT secret (defaults to a built-in key)
JWT_SECRET=your-super-secret-jwt-key-change-in-production
```

### 4. Create the database

```bash
psql -U postgres -c "CREATE DATABASE teamspace_db;"
```

### 5. Push schema to database

```bash
npx drizzle-kit push
```

### 6. Start development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## 🔧 Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `DATABASE_URL` | ✅ | — | PostgreSQL connection string |
| `JWT_SECRET` | ❌ | built-in key | JWT signing secret (change in production!) |

> **Note**: There is no MongoDB. This app uses **PostgreSQL** only.

---

## 📡 API Reference

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Create account |
| POST | `/api/auth/login` | Login |
| POST | `/api/auth/logout` | Logout (clears cookie) |
| GET | `/api/auth/me` | Get current user |
| PATCH | `/api/auth/me` | Update profile |

### Workspaces
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/workspaces` | List all user workspaces |
| POST | `/api/workspaces` | Create workspace |
| GET | `/api/workspaces/:id` | Get workspace + members |
| PATCH | `/api/workspaces/:id` | Update workspace |

### Invites
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/workspaces/:id/invite` | Send invite |
| GET | `/api/workspaces/:id/invite` | List invites |
| GET | `/api/invite/:token` | Get invite info |
| POST | `/api/invite/:token` | Accept invite |

### Channels & Messages
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/workspaces/:id/channels` | List channels |
| POST | `/api/workspaces/:id/channels` | Create channel |
| GET | `/api/workspaces/:id/channels/:chId/messages` | Get messages |
| POST | `/api/workspaces/:id/channels/:chId/messages` | Send message |
| GET | `.../messages/poll?since=ISO` | Poll new messages |

### Tasks
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/workspaces/:id/tasks` | List tasks |
| POST | `/api/workspaces/:id/tasks` | Create task |
| PATCH | `/api/workspaces/:id/tasks/:taskId` | Update task |
| DELETE | `/api/workspaces/:id/tasks/:taskId` | Delete task |

### Documents
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/workspaces/:id/documents` | List documents |
| POST | `/api/workspaces/:id/documents` | Create document |
| GET | `/api/workspaces/:id/documents/:docId` | Get document |
| PATCH | `/api/workspaces/:id/documents/:docId` | Update document |
| DELETE | `/api/workspaces/:id/documents/:docId` | Delete document |

### Files
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/workspaces/:id/files` | List files |
| POST | `/api/workspaces/:id/files` | Upload file (multipart) |
| DELETE | `/api/workspaces/:id/files/:fileId` | Delete file |

### Notifications
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/notifications` | Get all notifications |
| PATCH | `/api/notifications` | Mark read (`{ id }` or `{ all: true }`) |

---

## 🏭 Production Deployment

### Upgrade file storage (important!)
The current file upload stores base64 in PostgreSQL. For production, replace with:

```typescript
// src/app/api/workspaces/[workspaceId]/files/route.ts
// Replace the base64 block with:
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

const s3 = new S3Client({ region: process.env.AWS_REGION });
await s3.send(new PutObjectCommand({
  Bucket: process.env.S3_BUCKET,
  Key: `files/${uuidv4()}-${file.name}`,
  Body: Buffer.from(await file.arrayBuffer()),
  ContentType: file.type,
}));
const url = `https://${process.env.S3_BUCKET}.s3.amazonaws.com/${key}`;
```

### Deploy to Vercel

```bash
# Install Vercel CLI
npm i -g vercel

# Deploy
vercel --prod
```

Set environment variables in Vercel dashboard:
- `DATABASE_URL` — Neon, Supabase, or Railway PostgreSQL URL
- `JWT_SECRET` — A strong random string

### Docker Compose

```yaml
version: '3.8'
services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: postgresql://postgres:postgres@db:5432/teamspace
      JWT_SECRET: your-secret-here
    depends_on:
      - db

  db:
    image: postgres:15
    environment:
      POSTGRES_DB: teamspace
      POSTGRES_PASSWORD: postgres
    volumes:
      - pgdata:/var/lib/postgresql/data

volumes:
  pgdata:
```

---

## 🔐 Security Notes

- Passwords are hashed with **bcrypt** (12 rounds)
- JWT tokens stored in **httpOnly** cookies (not accessible via JS)
- All API routes validate session before responding
- Role-based access: only owners/admins can modify workspace settings
- Invite tokens are **UUID v4**, single-use, expire in 7 days
- File uploads are limited to **5MB** per file

---

## 🤝 Contributing

1. Fork the repo
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

---

## 📄 License

MIT © 2024 — Built as a portfolio project demonstrating full-stack Next.js development.

---

## 🙏 Acknowledgements

Built with:
- [Next.js](https://nextjs.org) by Vercel
- [Drizzle ORM](https://orm.drizzle.team) — TypeScript-first ORM
- [Tailwind CSS](https://tailwindcss.com) — Utility-first CSS
- [jose](https://github.com/panva/jose) — JWT in the edge
- [bcryptjs](https://github.com/dcodeIO/bcrypt.js) — Password hashing
