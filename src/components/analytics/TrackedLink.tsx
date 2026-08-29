"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { trackEvent } from "@/lib/analytics/client";

export function TrackedLink({
  href,
  eventName,
  payload,
  className,
  children,
  "aria-current": ariaCurrent,
  "aria-label": ariaLabel,
}: {
  href: string;
  eventName: string;
  payload?: Record<string, unknown>;
  className?: string;
  children: ReactNode;
  "aria-current"?: "page" | undefined;
  "aria-label"?: string;
}) {
  return (
    <Link
      href={href}
      className={className}
      aria-current={ariaCurrent}
      aria-label={ariaLabel}
      onClick={() => {
        try {
          trackEvent(eventName, { href, ...(payload ?? {}) });
        } catch {
          /* ignore */
        }
      }}
    >
      {children}
    </Link>
  );
}
