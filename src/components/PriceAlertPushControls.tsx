"use client";

import { useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

function decodeKey(key: string) {
  const base64 = key.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(key.length / 4) * 4, "=");
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

export function PriceAlertPushControls() {
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");

  async function changeSubscription(enable: boolean) {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
      setStatus("Tento prohlížeč Web Push nepodporuje. Upozornění najdeš pod zvonečkem.");
      return;
    }
    setBusy(true);
    try {
      const supabase = createBrowserSupabaseClient();
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration?.active) throw new Error("no service worker");
      const subscription = await registration.pushManager.getSubscription();

      if (!enable) {
        if (subscription) {
          const { error } = await supabase.from("price_watch_push_devices").delete().eq("endpoint", subscription.endpoint);
          if (error) throw error;
          await subscription.unsubscribe();
        }
        setStatus("Web Push je na tomto zařízení vypnutý.");
        return;
      }

      const { data: config, error: configError } = await supabase
        .from("price_watch_push_config").select("application_server_key").maybeSingle();
      if (configError || !config) {
        setStatus("Web Push ještě není aktivní. Upozornění najdeš pod zvonečkem.");
        return;
      }

      if (await Notification.requestPermission() !== "granted") {
        setStatus("Prohlížeč oznámení nepovolil.");
        return;
      }

      const current = subscription ?? await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: decodeKey(config.application_server_key),
      });
      const { data: existing, error: lookupError } = await supabase
        .from("price_watch_push_devices").select("id").eq("endpoint", current.endpoint).maybeSingle();
      if (lookupError) throw lookupError;
      if (!existing) {
        const { error } = await supabase.from("price_watch_push_devices").insert({ endpoint: current.endpoint });
        if (error) {
          if (!subscription) await current.unsubscribe();
          throw error;
        }
      }
      setStatus("Oznámení na tomto zařízení jsou zapnutá.");
    } catch {
      setStatus("Nastavení Web Push se nepodařilo změnit. Upozornění najdeš pod zvonečkem.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <button type="button" className="underline" disabled={busy} onClick={() => changeSubscription(true)}>Zapnout Web Push</button>
      <button type="button" className="underline" disabled={busy} onClick={() => changeSubscription(false)}>Vypnout na tomto zařízení</button>
      {status ? <p role="status" className="basis-full">{status}</p> : null}
    </div>
  );
}
