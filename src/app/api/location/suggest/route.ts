import { NextResponse } from "next/server";
import {
  MAPY_SUGGESTION_LIMIT,
  parseMapySuggestions,
} from "@/lib/locationApi";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const query = new URL(request.url).searchParams.get("q")?.trim() ?? "";
  if (query.length < 2) {
    return NextResponse.json({ suggestions: [] });
  }
  if (query.length > 120) {
    return NextResponse.json({ error: "Neplatný hledaný výraz." }, { status: 400 });
  }

  const apiKey = process.env.MAPY_API_KEY?.trim();
  if (!apiKey) {
    return NextResponse.json(
      { error: "Vyhledávání polohy není nakonfigurováno." },
      { status: 503 },
    );
  }

  const endpoint = new URL("https://api.mapy.com/v1/suggest");
  endpoint.searchParams.set("query", query);
  endpoint.searchParams.set("lang", "cs");
  endpoint.searchParams.set("limit", String(MAPY_SUGGESTION_LIMIT));
  endpoint.searchParams.set("type", "regional");
  endpoint.searchParams.set("locality", "cz");
  endpoint.searchParams.set("apikey", apiKey);

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6_000);
  try {
    const response = await fetch(endpoint, {
      headers: { accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) {
      return NextResponse.json(
        { error: "Vyhledávání polohy je dočasně nedostupné." },
        { status: 502 },
      );
    }
    return NextResponse.json({
      suggestions: parseMapySuggestions(await response.json()),
    });
  } catch {
    return NextResponse.json(
      { error: "Vyhledávání polohy je dočasně nedostupné." },
      { status: 502 },
    );
  } finally {
    clearTimeout(timeout);
  }
}
