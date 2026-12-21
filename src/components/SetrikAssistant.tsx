"use client";

import Link from "next/link";
import { useState } from "react";
import styles from "./SetrikAssistant.module.css";

type LiveOffer = {
  id: string;
  name: string;
  packaging: string | null;
  store: string;
  priceKc: number;
  unitPriceKc: number | null;
  unitLabel: string | null;
  savingsKc: number | null;
  savingsPercent: number | null;
  path: string;
};

type Message = {
  id: number;
  role: "assistant" | "user";
  text: string;
  href?: string;
  linkLabel?: string;
  offers?: LiveOffer[];
};

const QUICK = [
  "Najdi nejlevnější mléko",
  "Najdi máslo do 50 Kč",
  "Jak funguje hlídač ceny?",
  "Nejlevnější obchod pro seznam",
] as const;

function kc(value: number): string {
  return `${new Intl.NumberFormat("cs-CZ", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)} Kč`;
}

export function SetrikAssistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [pending, setPending] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 1,
      role: "assistant",
      text: "Jsem nákupní asistent Šetříku. Umím hledat skutečné aktivní nabídky, porovnat ceny a poradit s nákupním seznamem. Ceny si nevymýšlím.",
    },
  ]);

  async function send(value: string) {
    const clean = value.trim();
    if (!clean || pending) return;

    setMessages((current) => [
      ...current,
      { id: current.length + 1, role: "user", text: clean },
    ]);
    setInput("");

    let fallbackSearch = clean;
    setPending(true);
    try {
      const [{ parseShoppingAssistantLiveQuery }, { answerSetrikAssistant }] = await Promise.all([
        import("@/lib/shoppingAssistant"),
        import("@/lib/setrikAssistant"),
      ]);
      const liveQuery = parseShoppingAssistantLiveQuery(clean);
      if (!liveQuery) {
        const reply = answerSetrikAssistant(clean);
        setMessages((current) => [
          ...current,
          {
            id: current.length + 1,
            role: "assistant",
            text: reply.text,
            href: reply.href,
            linkLabel: reply.linkLabel,
          },
        ]);
        return;
      }

      fallbackSearch = liveQuery.search;
      const response = await fetch(
        `/api/assistant/offers?q=${encodeURIComponent(clean)}`,
        { cache: "no-store" },
      );
      const body = (await response.json()) as {
        ok?: boolean;
        offers?: LiveOffer[];
      };
      const offers = Array.isArray(body.offers) ? body.offers : [];

      if (response.ok && offers.length > 0) {
        const best = offers[0]!;
        const limitText = liveQuery.maxPrice != null
          ? ` do ${kc(liveQuery.maxPrice)}`
          : "";
        setMessages((current) => [
          ...current,
          {
            id: current.length + 1,
            role: "assistant",
            text: `Našel jsem ${offers.length} doložených aktivních nabídek${limitText}. Nejlevnější z výsledků je ${best.name} v ${best.store} za ${kc(best.priceKc)}.`,
            offers,
          },
        ]);
      } else if (response.ok) {
        setMessages((current) => [
          ...current,
          {
            id: current.length + 1,
            role: "assistant",
            text: `Pro „${liveQuery.search}“ jsem teď nenašel bezpečně doloženou aktivní nabídku.`,
            href: `/hledani?q=${encodeURIComponent(liveQuery.search)}`,
            linkLabel: "Otevřít plné hledání",
          },
        ]);
      } else {
        throw new Error("assistant_live_search_failed");
      }
    } catch {
      setMessages((current) => [
        ...current,
        {
          id: current.length + 1,
          role: "assistant",
          text: "Aktuální nabídky se teď nepodařilo načíst. Můžete pokračovat v běžném hledání Šetříku.",
          href: `/hledani?q=${encodeURIComponent(fallbackSearch)}`,
          linkLabel: "Otevřít hledání",
        },
      ]);
    } finally {
      setPending(false);
    }
  }

  return (
    <div className={styles.root}>
      {open ? (
        <section className={styles.panel} aria-label="Nákupní asistent Šetříku">
          <header className={styles.header}>
            <div>
              <strong>Nákupní asistent</strong>
              <small>Živá data Šetříku · bez placené AI</small>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Zavřít nákupního asistenta">
              ×
            </button>
          </header>

          <div className={styles.messages} aria-live="polite">
            {messages.map((message) => (
              <div
                key={message.id}
                className={message.role === "user" ? styles.userMessage : styles.assistantMessage}
              >
                <p>{message.text}</p>
                {message.offers?.length ? (
                  <div className={styles.offerList}>
                    {message.offers.map((offer) => (
                      <Link
                        key={offer.id}
                        href={offer.path}
                        className={styles.offerCard}
                        onClick={() => setOpen(false)}
                      >
                        <span>
                          <strong>{offer.name}</strong>
                          <small>{offer.store}{offer.packaging ? ` · ${offer.packaging}` : ""}</small>
                        </span>
                        <span className={styles.offerPrice}>
                          <strong>{kc(offer.priceKc)}</strong>
                          {offer.unitPriceKc != null && offer.unitLabel ? (
                            <small>{kc(offer.unitPriceKc)} {offer.unitLabel.replace("Kč ", "")}</small>
                          ) : null}
                        </span>
                      </Link>
                    ))}
                  </div>
                ) : null}
                {message.href && message.linkLabel ? (
                  <Link href={message.href} onClick={() => setOpen(false)}>
                    {message.linkLabel}
                  </Link>
                ) : null}
              </div>
            ))}
            {pending ? (
              <div className={styles.assistantMessage} role="status">
                <p>Hledám aktuální nabídky…</p>
              </div>
            ) : null}
          </div>

          {messages.length <= 1 ? (
            <div className={styles.quick}>
              {QUICK.map((label) => (
                <button key={label} type="button" onClick={() => void send(label)}>
                  {label}
                </button>
              ))}
            </div>
          ) : null}

          <form
            className={styles.form}
            onSubmit={(event) => {
              event.preventDefault();
              void send(input);
            }}
          >
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Např. nejlevnější mléko do 25 Kč"
              aria-label="Dotaz pro nákupního asistenta"
              maxLength={160}
              disabled={pending}
            />
            <button type="submit" disabled={pending}>
              {pending ? "Hledám…" : "Odeslat"}
            </button>
          </form>
          <small className={styles.note}>
            Nákupní dotazy hledají v aktuálních nabídkách. Nápověda funguje lokálně; žádná placená AI ani vymyšlené ceny.
          </small>
        </section>
      ) : null}

      <button
        type="button"
        className={styles.launcher}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? "Zavřít nákupního asistenta" : "Otevřít nákupního asistenta"}
      >
        Nákupní asistent
      </button>
    </div>
  );
}
