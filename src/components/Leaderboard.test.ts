import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  LeaderboardContent,
  leaderboardErrorDetails,
} from "./Leaderboard";

const base = {
  entries: [],
  loading: false,
  currentUserId: null,
  onRetry: vi.fn(),
};

describe("LeaderboardContent", () => {
  it("odliší chybu od skutečně prázdného žebříčku", () => {
    const errorHtml = renderToStaticMarkup(
      createElement(LeaderboardContent, {
        ...base,
        error: {
          code: "42501",
          message: "permission denied",
          details: "RLS",
          hint: "grant select",
        },
      }),
    );
    const emptyHtml = renderToStaticMarkup(
      createElement(LeaderboardContent, { ...base, error: null }),
    );

    expect(errorHtml).toContain("Zkusit znovu");
    expect(errorHtml).not.toContain("Žebříček je zatím prázdný");
    expect(emptyHtml).toContain("Žebříček je zatím prázdný");
    expect(emptyHtml).not.toContain("Zkusit znovu");
  });

  it("zachová bezpečné diagnostické hodnoty Supabase chyby", () => {
    expect(
      leaderboardErrorDetails({
        code: "42P01",
        message: "relation does not exist",
        details: "user_beans",
        hint: "create relation",
      }),
    ).toEqual({
      code: "42P01",
      message: "relation does not exist",
      details: "user_beans",
      hint: "create relation",
    });
  });
});
