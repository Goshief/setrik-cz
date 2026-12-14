"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { useAuthOptional } from "@/components/AuthProvider";
import styles from "./page.module.css";

const EMAIL_DOMAINS = [
  "seznam.cz", "gmail.com", "email.cz", "centrum.cz", "atlas.cz", "volny.cz",
  "post.cz", "outlook.cz", "outlook.com", "hotmail.com", "icloud.com",
];

function signInMessage(error: unknown) {
  const message = error instanceof Error ? error.message : String(error ?? "");
  if (/invalid login credentials/i.test(message)) return "E-mail nebo heslo nesouhlasí.";
  if (/email not confirmed/i.test(message)) return "Nejdřív potvrď e-mail odkazem ze zprávy.";
  if (/rate limit|too many requests/i.test(message)) return "Příliš mnoho pokusů. Zkus to za chvíli.";
  return "Přihlášení se nepodařilo. Zkus to znovu.";
}

type Props = { supabaseConfigured: boolean };

function isFetchNetworkError(error: unknown): boolean {
  const message =
    error instanceof Error
      ? error.message
      : typeof error === "object" && error !== null && "message" in error
        ? String(error.message)
        : String(error);

  return /failed to fetch|fetch failed|network request failed/i.test(message);
}

async function signInThroughServer(email: string, password: string) {
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "same-origin",
    cache: "no-store",
    body: JSON.stringify({ email, password }),
  });
  const body = (await response.json().catch(() => null)) as {
    error?: string;
  } | null;

  if (!response.ok) {
    throw new Error(body?.error || "Přihlášení se nepodařilo.");
  }
}

export function PrihlaseniClient({ supabaseConfigured }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const emailInput = useRef<HTMLInputElement>(null);
  const emailParts = email.trim().split("@");
  const [emailName, domainPrefix = ""] = emailParts;
  const matchingDomains = emailParts.length <= 2 && /^[^\s@]+$/.test(emailName)
    ? EMAIL_DOMAINS.filter((domain) => domain.startsWith(domainPrefix.toLowerCase()) && domain !== domainPrefix.toLowerCase())
    : [];

  function insertAtSign() {
    if (!email.includes("@")) setEmail(email.trimEnd() + "@");
    emailInput.current?.focus();
  }

  function chooseDomain(domain: string) {
    setEmail(emailName + "@" + domain);
    emailInput.current?.focus();
  }
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [signInAttempted, setSignInAttempted] = useState(false);
  const [pending, setPending] = useState(false);
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const registering = searchParams.get("registrace") === "1";
  const recovering = searchParams.get("obnova") === "1";
  const urlError = searchParams.get("error");
  const urlMessage = searchParams.get("message");
  const requestedNext = searchParams.get("next");
  const nextPath =
    requestedNext?.startsWith("/") && !requestedNext.startsWith("//") && !requestedNext.includes("\\")
      ? requestedNext
      : "/hledani";
  const auth = useAuthOptional();
  const authLoading = auth?.loading ?? true;
  const authUser = auth?.user ?? null;

  useEffect(() => {
    if (authLoading || !authUser?.email_confirmed_at || urlError || recovering) return;
    router.replace(nextPath);
  }, [authLoading, authUser, nextPath, recovering, router, urlError]);

  if (!supabaseConfigured) {
    return (
      <div className={styles.pageWide}>
        <h1 className={styles.title}>Přihlášení</h1>
        <div className={styles.setupBox} role="status">
          <p className={styles.setupLead}>
            <strong>Supabase zatím není připojené.</strong> Bez proměnných v{" "}
            <code className={styles.codeInline}>.env.local</code> nejde použít
            přihlášení ani synchronizaci seznamu s účtem.
          </p>
          <ol className={styles.setupSteps}>
            <li>
              Otevři projekt v{" "}
              <a
                href="https://supabase.com/dashboard"
                target="_blank"
                rel="noopener noreferrer"
                className={styles.setupLink}
              >
                Supabase Dashboard
              </a>
              .
            </li>
            <li>
              <strong>Project Settings → API</strong> — zkopíruj{" "}
              <em>Project URL</em> a <em>anon public</em> klíč (JWT).
            </li>
            <li>
              V kořeni projektu vytvoř soubor{" "}
              <code className={styles.codeInline}>.env.local</code> (vzor:{" "}
              <code className={styles.codeInline}>.env.example</code>).
            </li>
            <li>
              Podrobnosti: soubor <code className={styles.codeInline}>docs/AUTH_SETUP.md</code>{" "}
              v projektu.
            </li>
          </ol>
          <pre className={styles.envExample}>{`# .env.local (v kořeni složky setrik)
NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`}</pre>
          <p className={styles.setupHint}>
            Po uložení souboru <strong>ukonči a znovu spusť</strong>{" "}
            <code className={styles.codeInline}>npm run dev</code> — Next.js načte
            proměnné jen při startu.
          </p>
        </div>
        <div className={styles.setupNav}>
          <Link className={styles.setupNavBtn} href="/hledani">
            Přehled (ukázková data)
          </Link>
          <Link className={styles.setupNavLink} href="/">
            ← Úvodní stránka (tabulka)
          </Link>
        </div>
      </div>
    );
  }

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setSignInAttempted(true);
    setMessage(null);
    setPending(true);
    try {
      const normalizedEmail = email.trim();
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
      if (error) {
        if (!isFetchNetworkError(error)) {
          setMessage(signInMessage(error.message));
          return;
        }
        await signInThroughServer(normalizedEmail, password);
      }
      router.push(nextPath);
      router.refresh();
    } catch (err) {
      if (isFetchNetworkError(err)) {
        try {
          await signInThroughServer(email.trim(), password);
          router.push(nextPath);
          router.refresh();
          return;
        } catch (fallbackError) {
          setMessage(
            signInMessage(fallbackError),
          );
        }
      } else {
        setMessage(signInMessage(err));
      }
    } finally {
      setPending(false);
    }
  }

  function confirmationRedirect() {
    return `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
  }

  async function handleSignUp() {
    setMessage(null);
    setPending(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: confirmationRedirect(),
        },
      });
      if (error) {
        setMessage(error.message);
        return;
      }
      setPassword("");
      setShowPassword(false);
      setConfirmationEmail(email.trim());
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Chyba");
    } finally {
      setPending(false);
    }
  }

  async function handlePasswordReset() {
    if (!email.trim()) {
      setMessage("Vyplň e-mail.");
      return;
    }
    setPending(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const callback = new URL("/auth/callback", window.location.origin);
      callback.searchParams.set("next", "/prihlaseni?obnova=1");
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: callback.href });
      setMessage(error ? error.message : "Pokud účet existuje, e-mailem dorazí odkaz pro obnovu hesla.");
    } catch {
      setMessage("Odkaz se nepodařilo odeslat.");
    } finally {
      setPending(false);
    }
  }

  if (recovering) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Nové heslo</h1>
        <form className={styles.form} onSubmit={async (event) => {
          event.preventDefault();
          setPending(true);
          try {
            const { error } = await createBrowserSupabaseClient().auth.updateUser({ password });
            if (error) setMessage(error.message);
            else { router.replace("/"); router.refresh(); }
          } catch {
            setMessage("Heslo se nepodařilo uložit.");
          } finally {
            setPending(false);
          }
        }}>
          <label className={styles.label}>Nové heslo
            <input className={styles.input} type="password" autoComplete="new-password" minLength={6} required
              value={password} onChange={(event) => setPassword(event.target.value)} />
          </label>
          {message && <p role="status">{message}</p>}
          <button className={styles.primary} type="submit" disabled={pending || !authUser}>Uložit nové heslo</button>
        </form>
      </div>
    );
  }

  if (registering && confirmationEmail) {
    async function resendConfirmation() {
      if (!confirmationEmail) return;
      setPending(true);
      setMessage(null);
      try {
        const { error } = await createBrowserSupabaseClient().auth.resend({
          type: "signup",
          email: confirmationEmail,
          options: { emailRedirectTo: confirmationRedirect() },
        });
        setMessage(error ? "Odkaz se nepodařilo poslat. Zkus to za chvíli." : "Poslali jsme nový potvrzovací odkaz.");
      } catch {
        setMessage("Odkaz se nepodařilo poslat. Zkus to za chvíli.");
      } finally {
        setPending(false);
      }
    }

    return (
      <section className={styles.accountCard} aria-labelledby="confirmation-title">
        <div className={styles.brand}>Šetřík</div>
        <div className={styles.cardBody}>
          <h1 id="confirmation-title" className={styles.title}>Zkontroluj schránku</h1>
          <p className={styles.lead}>Potvrzovací odkaz jsme poslali na <strong>{confirmationEmail}</strong>. Po potvrzení se můžeš přihlásit.</p>
          <Link className={styles.primary} href={`/prihlaseni?next=${encodeURIComponent(nextPath)}`}>Přejít k přihlášení</Link>
          <button className={styles.secondary} type="button" disabled={pending} onClick={() => void resendConfirmation()}>Poslat odkaz znovu</button>
          {message && <p className={styles.msg} role="status">{message}</p>}
        </div>
      </section>
    );
  }

  const authErrorHint =
    urlError === "forbidden"
      ? "Tento účet je přihlášený, ale nemá oprávnění k administraci."
      : urlError === "auth"
        ? urlMessage
          ? urlMessage
          : "Odkaz se nepodařilo použít. Pokud už je e-mail potvrzený, přihlas se heslem."
        : urlError === "config"
          ? "Chybí konfigurace Supabase na serveru."
          : null;

  return (
    <section className={styles.accountCard}>
      <div className={styles.brand}>Šetřík</div>
      <div className={styles.cardBody}>
      <h1 className={styles.title}>{registering ? "Vytvoř si účet" : "Přihlášení"}</h1>
      <p className={styles.lead}>
        Ulož si nákupní seznam a hlídače cen.
      </p>

      {authErrorHint && !signInAttempted ? (
        <p className={styles.warn} role="alert">
          {authErrorHint}
        </p>
      ) : null}

      <form className={styles.form} onSubmit={registering ? (event) => { event.preventDefault(); void handleSignUp(); } : handleSignIn}>
        <div className={styles.label}>
          <label htmlFor="account-email">E-mail</label>
          <div className={styles.emailField}>
            <input
              id="account-email"
              ref={emailInput}
              type="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              required
              className={styles.input}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <button type="button" className={styles.atButton} onClick={insertAtSign} aria-label="Vložit zavináč">@</button>
          </div>
          {matchingDomains.length > 0 && (
            <div className={styles.emailDomains} role="group" aria-label="Nabízené e-mailové domény">
              {matchingDomains.map((domain) => (
                <button type="button" key={domain} onClick={() => chooseDomain(domain)}>@{domain}</button>
              ))}
            </div>
          )}
        </div>
        <label className={styles.label}>
          Heslo
          <span className={styles.passwordField}>
          <input
            type={showPassword ? "text" : "password"}
            autoComplete={registering ? "new-password" : "current-password"}
            required
            minLength={6}
            className={styles.input}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button className={styles.passwordToggle} type="button" onClick={() => setShowPassword(!showPassword)}>{showPassword ? "Skrýt" : "Zobrazit"}</button>
          </span>
        </label>
        {message ? <p className={styles.msg} role="status">{message}</p> : null}
        <div className={styles.actions}>
          <button type="submit" className={styles.primary} disabled={pending}>
            {registering ? "Vytvořit účet" : "Přihlásit se"}
          </button>
          <Link className={styles.secondary} href={`/prihlaseni?${registering ? "" : "registrace=1&"}next=${encodeURIComponent(nextPath)}`}>
            {registering ? "Mám účet" : "Vytvořit účet"}
          </Link>
        </div>
      </form>

      {!registering && (
        <p className={styles.footer}>
          <button type="button" disabled={pending} onClick={() => void handlePasswordReset()}>Zapomněli jste heslo?</button>
        </p>
      )}
      </div>
    </section>
  );
}
