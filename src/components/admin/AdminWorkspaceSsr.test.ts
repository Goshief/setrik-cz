import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

const imports = vi.hoisted(() => ({ cms: vi.fn(), editor: vi.fn() }));
vi.mock("./AdminCmsPanel", () => {
  imports.cms();
  return { AdminCmsPanel: () => { throw new Error("CMS workspace must not render on the Worker"); } };
});
vi.mock("./AdminProductEditor", () => {
  imports.editor();
  return { AdminProductEditor: () => { throw new Error("Product workspace must not render on the Worker"); } };
});

import { AdminCmsClient } from "./AdminCmsClient";
import { AdminProductEditorClient } from "./AdminProductEditorClient";

describe("admin interactive workspace SSR", () => {
  it("renders only the accessible loading shell without importing the CMS workspace", () => {
    const props = { adminEmail: "private-admin@example.test", initialContentEntries: [], editorData: null } as unknown as ComponentProps<typeof AdminCmsClient>;
    const html = renderToStaticMarkup(createElement(AdminCmsClient, props));
    expect(html).toContain('role="status"');
    expect(html).toContain("Načítám administraci");
    expect(html).not.toContain(props.adminEmail);
    expect(imports.cms).not.toHaveBeenCalled();
  });

  it("does not import or render the product editor during SSR", () => {
    const props = { selectedOffer: null, realItems: [] } as unknown as ComponentProps<typeof AdminProductEditorClient>;
    const html = renderToStaticMarkup(createElement(AdminProductEditorClient, props));
    expect(html).toContain('role="status"');
    expect(html).toContain("Načítám produktový editor");
    expect(imports.editor).not.toHaveBeenCalled();
  });
});
