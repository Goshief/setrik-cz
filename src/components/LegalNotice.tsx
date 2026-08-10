import { LEGAL_L1_GLOBAL_NOTICE } from "@/app/homeCopy";
import styles from "./LegalNotice.module.css";

type Props = {
  className?: string;
};

/**
 * L1 — globální disclaimer (homepage, výsledky, detail nabídky, scénáře).
 */
export function LegalNotice({ className }: Props) {
  return (
    <p
      className={[styles.legal, className].filter(Boolean).join(" ")}
      role="note"
    >
      {LEGAL_L1_GLOBAL_NOTICE}
    </p>
  );
}
