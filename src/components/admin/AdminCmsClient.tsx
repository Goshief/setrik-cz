"use client";

import dynamic from "next/dynamic";
import { createElement, type ComponentProps } from "react";
import type { AdminCmsPanel } from "./AdminCmsPanel";

const Panel = dynamic(() => import("./AdminCmsPanel").then((module) => module.AdminCmsPanel), {
  ssr: false,
  loading: () => createElement("div", { role: "status", style: { padding: 24 } }, "Načítám administraci…"),
});

/** Authorization and data stay server-side; the interactive workspace renders in the browser. */
export function AdminCmsClient(props: ComponentProps<typeof AdminCmsPanel>) {
  return createElement(Panel, props);
}
