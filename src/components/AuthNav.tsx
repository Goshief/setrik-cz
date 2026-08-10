"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuthOptional } from "./AuthProvider";
import styles from "./AuthNav.module.css";

/**
 * První serverový i klientský výstup musí být shodný (hydratace).
 * Skutečný odkaz / session doplníme až po mountu v prohlížeči.
 */
export function AuthNav() {
  const auth = useAuthOptional();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Záměr: první klientský paint = server HTML (žádný flash session). Toto není „odvozený stav z props“.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydratace navigace
    setMounted(true);
  }, []);

  if (!auth) {
    return null;
  }

  const { user, signOut } = auth;

  if (!mounted) {
    return (
      <span className={styles.hydrationShell} aria-hidden="true">
        Přihlásit
      </span>
    );
  }

  if (user?.email) {
    return (
      <div className={styles.wrap}>
        <span className={styles.email} title={user.email}>
          {user.email}
        </span>
        <button type="button" className={styles.btn} onClick={() => signOut()}>
          Odhlásit
        </button>
      </div>
    );
  }

  return (
    <Link href="/prihlaseni" className={styles.link}>
      Přihlásit
    </Link>
  );
}
