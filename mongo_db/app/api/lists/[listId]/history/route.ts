import { NextResponse } from "next/server";
import { getHistory, getList, parseObjectId } from "@/lib/data";
import { badRequest, databaseError } from "@/lib/http";

export const runtime = "nodejs";
type RouteContext = { params: Promise<{ listId: string }> };

export async function GET(_request: Request, { params }: RouteContext) {
  const { listId } = await params;
  const id = parseObjectId(listId);
  if (!id) return badRequest("Invalid list ID.");
  try {
    if (!(await getList(id))) return badRequest("List not found.", 404);
    return NextResponse.json({ history: await getHistory(id) });
  } catch (error) {
    return databaseError(error);
  }
}
