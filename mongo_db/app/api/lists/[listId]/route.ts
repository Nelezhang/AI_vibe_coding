import { NextResponse } from "next/server";
import { deleteList, getList, parseObjectId, updateList } from "@/lib/data";
import { badRequest, databaseError, readJson } from "@/lib/http";
import type { Task } from "@/lib/types";
import { isRecord, validateTaskText, validateTitle } from "@/lib/validation";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ listId: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const { listId } = await params;
  const id = parseObjectId(listId);
  if (!id) return badRequest("Invalid list ID.", 400);
  try {
    const list = await getList(id);
    return list ? NextResponse.json({ list }) : badRequest("List not found.", 404);
  } catch (error) {
    return databaseError(error);
  }
}

export async function PATCH(request: Request, { params }: RouteContext) {
  const { listId } = await params;
  const id = parseObjectId(listId);
  if (!id) return badRequest("Invalid list ID.", 400);
  const body = await readJson(request);
  if (!body) return badRequest("Send a JSON object.");
  const change: { title?: string; tasks?: Task[] } = {};
  if ("title" in body) {
    const error = validateTitle(body.title);
    if (error) return badRequest(error);
    change.title = (body.title as string).trim();
  }
  if ("tasks" in body) {
    if (!Array.isArray(body.tasks)) return badRequest("Tasks must be a list.");
    const tasks: Task[] = [];
    const seenIds = new Set<string>();
    for (const value of body.tasks) {
      if (!isRecord(value) || typeof value.id !== "string" || !value.id.trim()) {
        return badRequest("Every task needs an ID.");
      }
      if (seenIds.has(value.id)) return badRequest("Task IDs must be unique.");
      seenIds.add(value.id);
      const taskError = validateTaskText(value.text);
      if (taskError) return badRequest(taskError);
      if (typeof value.completed !== "boolean") {
        return badRequest("Every task needs a completion state.");
      }
      const createdAt = typeof value.createdAt === "string" ? new Date(value.createdAt) : new Date();
      if (Number.isNaN(createdAt.getTime())) return badRequest("A task has an invalid creation date.");
      tasks.push({
        id: value.id,
        text: (value.text as string).trim(),
        completed: value.completed,
        createdAt: createdAt.toISOString(),
      });
    }
    change.tasks = tasks;
  }
  if (Object.keys(change).length === 0) return badRequest("Provide a title or tasks to update.");
  try {
    const list = await updateList(id, change);
    return list ? NextResponse.json({ list }) : badRequest("List not found.", 404);
  } catch (error) {
    return databaseError(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const { listId } = await params;
  const id = parseObjectId(listId);
  if (!id) return badRequest("Invalid list ID.", 400);
  try {
    return (await deleteList(id))
      ? NextResponse.json({ deleted: true })
      : badRequest("List not found.", 404);
  } catch (error) {
    return databaseError(error);
  }
}
