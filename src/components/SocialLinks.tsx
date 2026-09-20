import { Instagram, Music2 } from "lucide-react";
import styles from "./SocialLinks.module.css";

const INSTAGRAM_URL = "https://www.instagram.com/setrik.cz/";

export function SocialLinks({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? `${styles.links} ${styles.compact}` : styles.links} aria-label="Sociální sítě">
      <a href={INSTAGRAM_URL} target="_blank" rel="noreferrer" aria-label="Šetřík na Instagramu">
        <Instagram aria-hidden="true" />
        <span>Instagram</span>
      </a>
      <span className={styles.comingSoon} aria-label="TikTok – připravujeme" title="TikTok – připravujeme">
        <Music2 aria-hidden="true" />
        <span>TikTok</span>
        <small>brzy</small>
      </span>
    </div>
  );
}
