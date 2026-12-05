import { NextResponse } from "next/server";
import { createList, getLists } from "@/lib/data";
import { badRequest, databaseError, readJson } from "@/lib/http";
import { validateTitle } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  try {
    return NextResponse.json({ lists: await getLists() });
  } catch (error) {
    return databaseError(error);
  }
}

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return badRequest("Send a JSON object.");
  const error = validateTitle(body.title);
  if (error) return badRequest(error);
  try {
    return NextResponse.json({ list: await createList((body.title as string).trim()) }, { status: 201 });
  } catch (error) {
    return databaseError(error);
  }
}
