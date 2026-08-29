"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export function LiveAutoRefresh({ seconds }: { seconds: number }) {
  const router = useRouter();

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, Math.max(5, seconds) * 1000);
    return () => window.clearInterval(timer);
  }, [router, seconds]);

  return null;
}
