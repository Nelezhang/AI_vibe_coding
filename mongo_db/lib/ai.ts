const DEFAULT_AI_URL = "https://api.openai.com/v1/chat/completions";
const DEFAULT_MODEL = "gpt-4o-mini";

export async function expandSearchPhrase(phrase: string): Promise<string[]> {
  const apiKey = process.env.AI_API_KEY;
  if (!apiKey) {
    throw new Error("AI search is not configured. Add AI_API_KEY to .env.local.");
  }

  const response = await fetch(process.env.AI_API_URL || DEFAULT_AI_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: process.env.AI_MODEL || DEFAULT_MODEL,
      temperature: 0,
      messages: [
        {
          role: "system",
          content:
            "Turn a user's todo search into up to 6 short keywords or phrases likely to occur in task descriptions. Return only a JSON array of strings.",
        },
        { role: "user", content: phrase },
      ],
    }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!response.ok) {
    throw new Error(`AI search service returned HTTP ${response.status}.`);
  }
  const payload: unknown = await response.json();
  if (!isChatResponse(payload)) {
    throw new Error("AI search service returned an unexpected response.");
  }
  const raw = payload.choices[0]?.message.content;
  if (typeof raw !== "string") {
    throw new Error("AI search service returned no search terms.");
  }

  let decoded: unknown;
  try {
    decoded = JSON.parse(raw.trim().replace(/^```(?:json)?\s*|\s*```$/g, ""));
  } catch {
    throw new Error("AI search service did not return valid search terms.");
  }
  if (!Array.isArray(decoded)) {
    throw new Error("AI search service did not return a list of search terms.");
  }
  const terms = decoded
    .filter((term): term is string => typeof term === "string")
    .map((term) => term.trim().slice(0, 80))
    .filter(Boolean)
    .slice(0, 6);
  if (terms.length === 0) throw new Error("AI search did not find useful search terms.");
  return terms;
}

function isChatResponse(value: unknown): value is {
  choices: { message: { content?: unknown } }[];
} {
  if (typeof value !== "object" || value === null || !("choices" in value)) return false;
  const choices = value.choices;
  return (
    Array.isArray(choices) &&
    typeof choices[0] === "object" &&
    choices[0] !== null &&
    "message" in choices[0] &&
    typeof choices[0].message === "object" &&
    choices[0].message !== null
  );
}

