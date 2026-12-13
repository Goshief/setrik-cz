"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BEANS_EXTRA_TASKS } from "@/lib/beansDailyTasks";
import { BEANS_REFRESH_EVENT } from "@/lib/beansEvents";
import styles from "./page.module.css";

export function DailyBeansExtraTasks() {
  const [done, setDone] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    function refresh() {
      void fetch("/api/zrnka/ukoly", { cache: "no-store", signal: controller.signal })
        .then(async (response) => {
          if (!response.ok) throw Error();
          const result = await response.json();
          if (!controller.signal.aborted) {
            setDone(result.done);
            setFailed(false);
          }
        })
        .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    }
    refresh();
    window.addEventListener(BEANS_REFRESH_EVENT, refresh);
    window.addEventListener("focus", refresh);
    return () => {
      controller.abort();
      window.removeEventListener(BEANS_REFRESH_EVENT, refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  return BEANS_EXTRA_TASKS.map(({ id, title, href }) => (
    <li key={id}>
      <div>
        <h3>{title}</h3>
        <Link href={href}>Přejít k úkolu</Link>
      </div>
      <span className={done?.includes(id) ? styles.done : styles.available}>
        {failed ? "Stav nedostupný" : done?.includes(id) ? "Splněno" : done ? "Čeká · +1 zrnko" : "Načítám"}
      </span>
    </li>
  ));
}
