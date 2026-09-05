"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { answerSetrikAssistant } from "@/lib/setrikAssistant";
import styles from "./SetrikAssistant.module.css";

type Message = {
  id: number;
  role: "assistant" | "user";
  text: string;
  href?: string;
  linkLabel?: string;
};

const QUICK = [
  "Najdi levnější produkt",
  "Jak funguje hlídač ceny?",
  "Nejlevnější obchod pro seznam",
] as const;

export function SetrikAssistant() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 1,
      role: "assistant",
      text: "Jsem bezplatný průvodce Šetříkem. Pomůžu s cenami, akcemi, hlídačem a nákupním seznamem.",
    },
  ]);
  const nextId = useMemo(() => messages.length + 1, [messages.length]);

  function send(value: string) {
    const clean = value.trim();
    if (!clean) return;
    const reply = answerSetrikAssistant(clean);
    setMessages((current) => [
      ...current,
      { id: current.length + 1, role: "user", text: clean },
      {
        id: current.length + 2,
        role: "assistant",
        text: reply.text,
        href: reply.href,
        linkLabel: reply.linkLabel,
      },
    ]);
    setInput("");
  }

  return (
    <div className={styles.root}>
      {open ? (
        <section className={styles.panel} aria-label="Průvodce Šetříkem">
          <header className={styles.header}>
            <div>
              <strong>Průvodce Šetříkem</strong>
              <small>Bez placené AI</small>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Zavřít průvodce">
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
                {message.href && message.linkLabel ? (
                  <Link href={message.href} onClick={() => setOpen(false)}>
                    {message.linkLabel}
                  </Link>
                ) : null}
              </div>
            ))}
          </div>

          {messages.length <= 1 ? (
            <div className={styles.quick}>
              {QUICK.map((label) => (
                <button key={label} type="button" onClick={() => send(label)}>
                  {label}
                </button>
              ))}
            </div>
          ) : null}

          <form
            className={styles.form}
            onSubmit={(event) => {
              event.preventDefault();
              send(input);
            }}
          >
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder="Např. kde koupit mléko?"
              aria-label="Dotaz pro průvodce"
              maxLength={160}
            />
            <button type="submit">Odeslat</button>
          </form>
          <small className={styles.note}>Pravidlový pomocník. Ceny si nevymýšlí; neznámé dotazy posílá do hledání.</small>
        </section>
      ) : null}

      <button
        type="button"
        className={styles.launcher}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-label={open ? "Zavřít průvodce Šetříkem" : "Otevřít průvodce Šetříkem"}
      >
        Poradit
      </button>
    </div>
  );
}
