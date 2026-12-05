import { NextResponse } from "next/server";
import { getPreferences, savePreferences } from "@/lib/data";
import { badRequest, databaseError, readJson } from "@/lib/http";
import { isColor, isFont } from "@/lib/validation";

export const runtime = "nodejs";

export async function GET() {
  try {
    return NextResponse.json({ preferences: await getPreferences() });
  } catch (error) {
    return databaseError(error);
  }
}

export async function PATCH(request: Request) {
  const body = await readJson(request);
  if (!body) return badRequest("Send a JSON object.");
  if (!isFont(body.font)) return badRequest("Choose a supported font.");
  if (!isColor(body.color)) return badRequest("Choose a supported color.");
  try {
    return NextResponse.json({
      preferences: await savePreferences({ font: body.font, color: body.color }),
    });
  } catch (error) {
    return databaseError(error);
  }
}
