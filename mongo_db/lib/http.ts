import { NextResponse } from "next/server";

export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await request.json();
    return typeof body === "object" && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function badRequest(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function databaseError(error: unknown) {
  console.error("Todo API request failed:", error);
  return badRequest("The request could not be completed. Check the server configuration and try again.", 500);
}
