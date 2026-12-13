import type { BeansExtraTask } from "@/lib/beansDailyTasks";
import { dispatchBeansRefresh } from "@/lib/beansEvents";

const inFlight = new Set<BeansExtraTask>();

export async function completeBeansTask(task: BeansExtraTask) {
  if (inFlight.has(task)) return;
  inFlight.add(task);
  try {
    const response = await fetch("/api/zrnka/ukoly", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ task }),
      keepalive: true,
    });
    if (response.ok && (await response.json()).awarded) dispatchBeansRefresh();
  } catch {
    // The feature that earned the point remains usable during a connection failure.
  } finally {
    inFlight.delete(task);
  }
}
