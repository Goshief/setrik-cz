"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { useAuthOptional } from "@/components/AuthProvider";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { authFailureMessage, authNeedsServerFallback, AUTH_UNAVAILABLE, registrationValidationMessage, safeLoginDestination } from "./loginState";
import styles from "./page.module.css";

type Props = { supabaseConfigured: boolean };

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
    throw { status: response.status, message: body?.error };
  }
}

export function PrihlaseniClient(props: Props) {
  const mode = useSearchParams().get("rezim");
  return <AccountForm key={mode === "registrace" ? "signup" : "login"} {...props} />;
}

function AccountForm({ supabaseConfigured }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [confirmationSent, setConfirmationSent] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const registering = searchParams.get("rezim") === "registrace";
  const urlError = searchParams.get("error");
  const nextPath = safeLoginDestination(searchParams.get("next"));
  const auth = useAuthOptional();
  const authLoading = auth?.loading ?? true;
  const authUser = auth?.user ?? null;

  useEffect(() => {
    if (authLoading || !authUser || urlError) return;
    router.replace(nextPath);
  }, [authLoading, authUser, nextPath, router, urlError]);

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    setPending(true);
    try {
      const normalizedEmail = email.trim();
      try {
        const supabase = createBrowserSupabaseClient();
        const { error } = await supabase.auth.signInWithPassword({
          email: normalizedEmail,
          password,
        });
        if (error) throw error;
      } catch (error) {
        if (!authNeedsServerFallback(error)) throw error;
        await signInThroughServer(normalizedEmail, password);
      }
      router.push(nextPath);
      router.refresh();
    } catch (error) {
      setMessage(authFailureMessage(error));
    } finally {
      setPending(false);
    }
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    const validationError = registrationValidationMessage(password, confirmation);
    setMessage(validationError);
    if (validationError) return;
    setPending(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const callback = new URL("/auth/callback", window.location.origin);
      callback.searchParams.set("next", nextPath);
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: callback.toString(),
        },
      });
      if (error) {
        setMessage(authFailureMessage(error, "signup"));
        return;
      }
      if (data.session) {
        router.push(nextPath);
        router.refresh();
        return;
      }
      setPassword("");
      setConfirmation("");
      setConfirmationSent(true);
    } catch (err) {
      setMessage(authFailureMessage(err, "signup"));
    } finally {
      setPending(false);
    }
  }

  const authErrorHint =
    urlError === "forbidden"
      ? "Tento účet je přihlášený, ale nemá oprávnění k administraci."
      : urlError === "auth"
        ? "Přihlášení se nepodařilo dokončit. Zkuste to znovu."
        : urlError === "config"
          ? AUTH_UNAVAILABLE
          : null;

  return (
    <div className={styles.page}>
      <Card>
        <CardHeader className="text-center">
          <h1 className={styles.title}>{registering ? "Vytvořit účet" : "Přihlášení"}</h1>
          <p className={styles.lead}>
            Synchronizujte nákupní seznam a sledované produkty mezi zařízeními.
          </p>
        </CardHeader>
        <CardContent>
          {authErrorHint || !supabaseConfigured ? (
            <p className={styles.warn} role="alert">
              {!supabaseConfigured ? AUTH_UNAVAILABLE : authErrorHint}
            </p>
          ) : null}
          {supabaseConfigured ? (
            <nav className={styles.modeSwitch} aria-label="Přístup k účtu">
              <Link href={{ pathname: "/prihlaseni", query: { next: nextPath } }}
                aria-current={!registering ? "page" : undefined}>
                Přihlášení
              </Link>
              <Link href={{ pathname: "/prihlaseni", query: { rezim: "registrace", next: nextPath } }}
                aria-current={registering ? "page" : undefined}>
                Registrace
              </Link>
            </nav>
          ) : null}
          {supabaseConfigured && registering && confirmationSent ? (
            <div role="status">
              <h2 className="font-semibold">Zkontrolujte e-mail</h2>
              <p>Pokud vám dorazí potvrzovací odkaz, otevřete ho a dokončete registraci.</p>
            </div>
          ) : null}
          {supabaseConfigured && (!registering || !confirmationSent) ? (
            <form className={styles.form} onSubmit={registering ? handleSignUp : handleSignIn} aria-busy={pending}>
              <label className={styles.label}>
                E-mail
                <input
                  type="email"
                  autoComplete="email"
                  required
                  className={styles.input}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
              <label className={styles.label}>
                Heslo
                <input
                  type="password"
                  autoComplete={registering ? "new-password" : "current-password"}
                  required
                  minLength={registering ? 6 : undefined}
                  className={styles.input}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              {registering ? (
                <label className={styles.label}>
                  Zopakujte heslo
                  <input
                    type="password"
                    autoComplete="new-password"
                    required
                    className={styles.input}
                    value={confirmation}
                    onChange={(e) => setConfirmation(e.target.value)}
                  />
                </label>
              ) : null}
              {message ? <p className={styles.msg} role="status">{message}</p> : null}
              <div className={styles.actions}>
                <button type="submit" className={styles.primary} disabled={pending}>
                  {pending ? "Čekejte…" : registering ? "Vytvořit účet" : "Přihlásit se"}
                </button>
              </div>
            </form>
          ) : null}
        </CardContent>
      </Card>

      <p className={styles.footer}>
        <Link href="/hledani">Přehled</Link>
        <span aria-hidden="true"> · </span>
        <Link href="/">Úvodní stránka</Link>
      </p>
    </div>
  );
}
