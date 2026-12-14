"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useAuthOptional } from "@/components/AuthProvider";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

export function AccountProfileForm({ email, name }: { email: string; name: string }) {
  const auth = useAuthOptional();
  const router = useRouter();
  const [value, setValue] = useState(name);
  const [saved, setSaved] = useState(name);
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(false);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const displayName = value.trim();
    if (pending || displayName === saved || displayName.length > 80) return;
    setPending(true);
    setStatus("");
    try {
      const { error } = await createBrowserSupabaseClient().auth.updateUser({
        data: { display_name: displayName },
      });
      if (error) throw error;
      setValue(displayName);
      setSaved(displayName);
      setStatus("Jméno je uložené.");
    } catch {
      setStatus("Jméno se nepodařilo uložit. Zkus to znovu.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <form className="space-y-4" onSubmit={save}>
        <label className="block font-medium" htmlFor="account-name">Jméno</label>
        <input id="account-name" autoComplete="name" maxLength={80} className="w-full rounded-lg border border-emerald-200 px-3 py-2" value={value}
          onChange={(event) => { setValue(event.target.value); setStatus(""); }} />
        <p><span className="font-medium">Ověřený e-mail</span><br /><span className="break-all">{email}</span></p>
        <button type="submit" disabled={pending || value.trim() === saved} className="rounded-lg bg-emerald-800 px-4 py-2 font-semibold text-white disabled:opacity-50">
          {pending ? "Ukládám…" : "Uložit jméno"}
        </button>
        {status && <p role="status">{status}</p>}
      </form>
      <button type="button" className="mt-5 text-sm font-semibold text-emerald-900 underline" disabled={!auth}
        onClick={async () => { await auth?.signOut(); router.replace("/prihlaseni"); router.refresh(); }}>
        Odhlásit se
      </button>
    </>
  );
}
