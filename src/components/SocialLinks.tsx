import { Instagram, Music2 } from "lucide-react";
import styles from "./SocialLinks.module.css";

const INSTAGRAM_URL = "https://www.instagram.com/setrik.cz/";
const TIKTOK_URL = "https://www.tiktok.com/@setrikcz";

export function SocialLinks({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? `${styles.links} ${styles.compact}` : styles.links} aria-label="Sociální sítě">
      <a href={INSTAGRAM_URL} target="_blank" rel="noreferrer" aria-label="Šetřík na Instagramu">
        <Instagram aria-hidden="true" />
        <span>Instagram</span>
      </a>
      <a href={TIKTOK_URL} target="_blank" rel="noreferrer" aria-label="Šetřík na TikToku">
        <Music2 aria-hidden="true" />
        <span>TikTok</span>
      </a>
    </div>
  );
}
