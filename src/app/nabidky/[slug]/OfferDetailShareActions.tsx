"use client";

import { useState } from "react";
import styles from "./OfferDetailExtras.module.css";

type Props = {
  title: string;
  canonicalPath: string;
};

export function OfferDetailShareActions({ title, canonicalPath }: Props) {
  const [status, setStatus] = useState<string | null>(null);
  const publicUrl = new URL(canonicalPath, "https://setrik.cz").toString();
  const encodedUrl = encodeURIComponent(publicUrl);
  const encodedText = encodeURIComponent(`Podívej se na tuto nabídku na Šetříku: ${title}`);

  const getCurrentUrl = () => new URL(canonicalPath, window.location.origin).toString();

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(getCurrentUrl());
      setStatus("Odkaz zkopírován.");
    } catch {
      setStatus("Odkaz se nepodařilo zkopírovat.");
    }
  };

  const systemShare = async () => {
    if (!navigator.share) {
      await copy();
      return;
    }
    try {
      await navigator.share({
        title: `${title} | Šetřík`,
        text: `Podívej se na tuto nabídku na Šetříku: ${title}`,
        url: getCurrentUrl(),
      });
      setStatus("Nabídka sdílena.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setStatus("Sdílení se nepodařilo otevřít.");
    }
  };

  return (
    <section className={styles.sharePanel} aria-labelledby="offer-share-title">
      <div>
        <h2 id="offer-share-title">Sdílet nabídku</h2>
        <p>Pošlete cenu někomu do mobilu, e-mailu nebo sociální sítě.</p>
      </div>
      <div className={styles.shareButtons}>
        <button type="button" onClick={systemShare}>Sdílet…</button>
        <button type="button" onClick={copy}>Kopírovat odkaz</button>
        <a href={`mailto:?subject=${encodeURIComponent(`${title} | Šetřík`)}&body=${encodedText}%0A${encodedUrl}`}>E-mail</a>
        <a href={`https://wa.me/?text=${encodedText}%20${encodedUrl}`} target="_blank" rel="noreferrer">WhatsApp</a>
        <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`} target="_blank" rel="noreferrer">Facebook</a>
      </div>
      {status ? <small role="status">{status}</small> : null}
    </section>
  );
}
