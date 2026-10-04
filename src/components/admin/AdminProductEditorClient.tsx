"use client";

import dynamic from "next/dynamic";
import { createElement, type ComponentProps } from "react";
import type { AdminProductEditor } from "./AdminProductEditor";

const Editor = dynamic(() => import("./AdminProductEditor").then((module) => module.AdminProductEditor), {
  ssr: false,
  loading: () => createElement("div", { role: "status" }, "Načítám produktový editor…"),
});

export function AdminProductEditorClient(props: ComponentProps<typeof AdminProductEditor>) {
  return createElement(Editor, props);
}
