import { NextResponse } from "next/server";
import { changeTask, parseObjectId } from "@/lib/data";
import { badRequest, databaseError, readJson } from "@/lib/http";
import { validateTaskText } from "@/lib/validation";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ listId: string; taskId: string }> };

export async function PATCH(request: Request, { params }: RouteContext) {
  const { listId, taskId } = await params;
  const id = parseObjectId(listId);
  if (!id) return badRequest("Invalid list ID.");
  const body = await readJson(request);
  if (!body) return badRequest("Send a JSON object.");
  const change: { text?: string; completed?: boolean } = {};
  if ("text" in body) {
    const error = validateTaskText(body.text);
    if (error) return badRequest(error);
    change.text = (body.text as string).trim();
  }
  if ("completed" in body) {
    if (typeof body.completed !== "boolean") {
      return badRequest("The completed value must be true or false.");
    }
    change.completed = body.completed;
  }
  if (Object.keys(change).length === 0) return badRequest("Provide task text or completion state.");
  try {
    const list = await changeTask(id, taskId, change);
    return list
      ? NextResponse.json({ list })
      : badRequest("List or task not found.", 404);
  } catch (error) {
    return databaseError(error);
  }
}

export async function DELETE(_request: Request, { params }: RouteContext) {
  const { listId, taskId } = await params;
  const id = parseObjectId(listId);
  if (!id) return badRequest("Invalid list ID.");
  try {
    const list = await changeTask(id, taskId, {}, true);
    return list
      ? NextResponse.json({ list })
      : badRequest("List or task not found.", 404);
  } catch (error) {
    return databaseError(error);
  }
}
