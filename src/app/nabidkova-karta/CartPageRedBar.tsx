"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { NABIDKOVA_KOSIK_PAGE } from "@/app/homeCopy";
import styles from "./ShoppingListClient.module.css";

export function CartPageRedBar() {
  const router = useRouter();

  return (
    <header className={styles.cartRedBar} aria-label="Navigace nákupního seznamu">
      <button
        type="button"
        className={styles.cartRedBarBack}
        onClick={() => router.back()}
      >
        {NABIDKOVA_KOSIK_PAGE.barBack}
      </button>
      <div className={styles.cartRedBarTitle} role="presentation">
        <span className={styles.cartRedBarCartEmoji} aria-hidden="true">
          🛒
        </span>
        <span>Můj nákupní seznam</span>
      </div>
      <Link
        href="/zrnka"
        className={styles.cartRedBarEsterka}
        aria-label={NABIDKOVA_KOSIK_PAGE.barEsterkaAria}
        title={NABIDKOVA_KOSIK_PAGE.barEsterkaAria}
      >
        <span aria-hidden="true">🤖</span>
      </Link>
    </header>
  );
}
