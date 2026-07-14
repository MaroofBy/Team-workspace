import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { tasks, workspaceMembers, users, notifications } from "@/db/schema";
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
      id: tasks.id,
      title: tasks.title,
      description: tasks.description,
      status: tasks.status,
      priority: tasks.priority,
      dueDate: tasks.dueDate,
      position: tasks.position,
      createdAt: tasks.createdAt,
      updatedAt: tasks.updatedAt,
      assignedTo: {
        id: users.id,
        name: users.name,
        avatar: users.avatar,
      },
    })
    .from(tasks)
    .leftJoin(users, eq(tasks.assignedToUserId, users.id))
    .where(eq(tasks.workspaceId, workspaceId));

  return NextResponse.json({ tasks: result });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { workspaceId } = await params;
  const { title, description, status, priority, assignedToUserId, dueDate } = await req.json();

  if (!title) return NextResponse.json({ error: "Title required" }, { status: 400 });

  const [member] = await db
    .select()
    .from(workspaceMembers)
    .where(and(eq(workspaceMembers.workspaceId, workspaceId), eq(workspaceMembers.userId, session.userId)));

  if (!member) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const [task] = await db
    .insert(tasks)
    .values({
      workspaceId,
      title,
      description,
      status: status || "todo",
      priority: priority || "medium",
      assignedToUserId: assignedToUserId || null,
      createdByUserId: session.userId,
      dueDate: dueDate ? new Date(dueDate) : null,
    })
    .returning();

  if (assignedToUserId && assignedToUserId !== session.userId) {
    await db.insert(notifications).values({
      userId: assignedToUserId,
      workspaceId,
      type: "task_assigned",
      title: "New Task Assigned",
      body: `${session.name} assigned you a task: "${title}"`,
      link: `/dashboard/${workspaceId}?tab=tasks`,
    });
  }

  return NextResponse.json({ task });
}
