"use client";

import { useEffect, useRef } from "react";
import type { BeansExtraTask } from "@/lib/beansDailyTasks";
import { completeBeansTask } from "@/lib/completeBeansTask";

export function BeansTaskMarker({ task }: { task: BeansExtraTask }) {
  const marker = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!marker.current) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      observer.disconnect();
      void completeBeansTask(task);
    });
    observer.observe(marker.current);
    return () => observer.disconnect();
  }, [task]);

  return <span ref={marker} className="block h-px" aria-hidden="true" />;
}
