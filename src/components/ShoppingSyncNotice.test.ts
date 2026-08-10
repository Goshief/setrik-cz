import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ShoppingSyncNotice } from "./ShoppingSyncNotice";

describe("ShoppingSyncNotice", () => {
  it("ukáže srozumitelnou chybu a možnost opakování", () => {
    const html = renderToStaticMarkup(
      React.createElement(ShoppingSyncNotice, {
        issue: {
          operation: "insert",
          listKey: "p:107",
          message: "permission denied for table user_shopping_list",
          code: "42501",
          details: null,
          hint: null,
          status: 401,
          statusCode: 401,
          name: null,
          cause: null,
        },
        pending: false,
        onRetry: vi.fn(),
        onDismiss: vi.fn(),
      }),
    );
    expect(html).toContain("Změna byla vrácena zpět");
    expect(html).toContain("Opakovat synchronizaci");
    expect(html).toContain('role="alert"');
  });
});
