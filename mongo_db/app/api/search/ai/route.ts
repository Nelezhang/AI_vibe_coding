import { NextResponse } from "next/server";
import { expandSearchPhrase } from "@/lib/ai";
import { searchTasks } from "@/lib/data";
import { badRequest, databaseError, readJson } from "@/lib/http";
import { validateSearchPhrase } from "@/lib/validation";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const body = await readJson(request);
  if (!body) return badRequest("Send a JSON object.");
  const error = validateSearchPhrase(body.query);
  if (error) return badRequest(error);
  let terms: string[];
  try {
    terms = await expandSearchPhrase((body.query as string).trim());
  } catch (error) {
    console.error("AI search service failed:", error);
    return badRequest(
      "AI search is temporarily unavailable. Check AI_API_KEY and the AI service connection, or use basic search.",
      503,
    );
  }
  try {
    const results = await searchTasks(terms);
    return NextResponse.json({ results: results.map(({ score: _score, ...result }) => result) });
  } catch (error) {
    return databaseError(error);
  }
}
