"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";
import { useAuthOptional } from "@/components/AuthProvider";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { authFailureMessage, authNeedsServerFallback, AUTH_UNAVAILABLE, safeLoginDestination } from "./loginState";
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

export function PrihlaseniClient({ supabaseConfigured }: Props) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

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

  async function handleSignUp(form: HTMLFormElement | null) {
    if (!form?.reportValidity()) return;
    setMessage(null);
    setPending(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });
      if (error) {
        setMessage(authFailureMessage(error, "signup"));
        return;
      }
      setMessage(
        "Účet vytvořen. Pokud máš zapnuté potvrzení e-mailem, zkontroluj schránku.",
      );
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
          <h1 className={styles.title}>Přihlášení</h1>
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
            <form className={styles.form} onSubmit={handleSignIn} aria-busy={pending}>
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
                  autoComplete="current-password"
                  required
                  minLength={6}
                  className={styles.input}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </label>
              {message ? <p className={styles.msg} role="status">{message}</p> : null}
              <div className={styles.actions}>
                <button type="submit" className={styles.primary} disabled={pending}>
                  {pending ? "Čekejte…" : "Přihlásit"}
                </button>
                <button
                  type="button"
                  className={styles.secondary}
                  disabled={pending}
                  onClick={(event) => void handleSignUp(event.currentTarget.form)}
                >
                  Registrovat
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
