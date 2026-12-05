import { NextResponse } from "next/server";
import { searchTasks } from "@/lib/data";
import { badRequest, databaseError, readJson } from "@/lib/http";
import { validateSearchPhrase } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return badRequest("Send a JSON object.");
  const error = validateSearchPhrase(body.query);
  if (error) return badRequest(error);
  try {
    const terms = (body.query as string).trim().split(/\s+/).slice(0, 8);
    const results = await searchTasks(terms);
    return NextResponse.json({ results: results.map(({ score: _score, ...result }) => result) });
  } catch (error) {
    return databaseError(error);
  }
}
