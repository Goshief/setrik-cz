"use client";

import { useEffect, useState } from "react";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export function PwaInstall() {
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }

    const media = window.matchMedia("(display-mode: standalone)");
    setInstalled(media.matches);

    const handlePrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstalled(true);
      setInstallEvent(null);
    };

    window.addEventListener("beforeinstallprompt", handlePrompt);
    window.addEventListener("appinstalled", handleInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", handlePrompt);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  if (installed || !installEvent) return null;

  const install = async () => {
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setInstallEvent(null);
  };

  return (
    <button
      type="button"
      onClick={install}
      style={{
        position: "fixed",
        right: 16,
        bottom: 16,
        zIndex: 60,
        border: 0,
        borderRadius: 999,
        padding: "11px 16px",
        background: "#0f7b2a",
        color: "#fff",
        fontWeight: 800,
        boxShadow: "0 8px 24px rgba(15, 23, 42, .18)",
        cursor: "pointer",
      }}
      aria-label="Nainstalovat Šetřík do zařízení"
    >
      Nainstalovat Šetřík
    </button>
  );
}
