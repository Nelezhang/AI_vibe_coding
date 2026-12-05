import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { addTask, parseObjectId } from "@/lib/data";
import { badRequest, databaseError, readJson } from "@/lib/http";
import { validateTaskText } from "@/lib/validation";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ listId: string }> };

export async function POST(request: Request, { params }: RouteContext) {
  const { listId } = await params;
  const id = parseObjectId(listId);
  if (!id) return badRequest("Invalid list ID.");
  const body = await readJson(request);
  if (!body) return badRequest("Send a JSON object.");
  const error = validateTaskText(body.text);
  if (error) return badRequest(error);
  try {
    const list = await addTask(id, {
      id: randomUUID(),
      text: (body.text as string).trim(),
      completed: false,
      createdAt: new Date().toISOString(),
    });
    return list
      ? NextResponse.json({ list }, { status: 201 })
      : badRequest("List not found.", 404);
  } catch (error) {
    return databaseError(error);
  }
}
