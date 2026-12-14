"use client";

import { useActionState, useRef, useState } from "react";
import { removeCard, saveCard } from "./actions";
import { loyaltyBarcode } from "./barcode";

type Card = { id: string; store: string; code: string; format: string };
const primary = "rounded-xl bg-emerald-800 px-4 py-2.5 font-semibold text-white disabled:opacity-50";
const secondary = "rounded-xl border border-emerald-200 px-4 py-2.5 font-semibold text-emerald-950";
const input = "mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5";

function Editor({ card, close }: { card?: Card; close: () => void }) {
  const [store, setStore] = useState(card?.store ?? "");
  const [code, setCode] = useState(card?.code ?? "");
  const [format, setFormat] = useState(card?.format ?? "number");
  const [message, action, pending] = useActionState(async (state: string, form: FormData) => {
    const result = await saveCard(state, form);
    if (result === "Karta uložena.") close();
    return result;
  }, "");

  return (
    <form action={action} className="space-y-3 rounded-2xl border border-emerald-200 bg-white p-5">
      <h2 className="text-xl font-bold">{card ? "Upravit kartu" : "Přidat kartu"}</h2>
      <input type="hidden" name="id" value={card?.id ?? ""} />
      <label className="block font-medium">Obchod
        <input name="store" className={input} required maxLength={60} value={store} onChange={(event) => setStore(event.target.value)} placeholder="Např. Albert" />
      </label>
      <label className="block font-medium">Číslo karty
        <input name="code" className={input} required inputMode="numeric" maxLength={40} value={code} onChange={(event) => setCode(event.target.value)} />
      </label>
      <label className="block font-medium">Typ kódu
        <select name="format" className={input} value={format} onChange={(event) => setFormat(event.target.value)}>
          <option value="number">Zobrazit číslo karty</option>
          <option value="ean13">EAN-13 (13 číslic)</option>
          <option value="ean8">EAN-8 (8 číslic)</option>
          <option value="upca">UPC-A (12 číslic)</option>
        </select>
      </label>
      <div className="flex flex-wrap gap-2">
        <button className={primary} disabled={pending}>{pending ? "Ukládám…" : "Uložit kartu"}</button>
        <button className={secondary} disabled={pending} type="button" onClick={close}>Zrušit</button>
      </div>
      {message && <p role="status">{message}</p>}
    </form>
  );
}

function CardTile({ card, edit }: { card: Card; edit: () => void }) {
  const codeDialog = useRef<HTMLDialogElement>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const [message, action, pending] = useActionState(removeCard, "");
  const bits = loyaltyBarcode(card.code, card.format);

  return (
    <article className="rounded-2xl border border-emerald-100 bg-white p-5">
      <h2 className="break-words text-xl font-bold text-emerald-950">{card.store}</h2>
      <p className="mt-1 text-slate-600">•••• {card.code.slice(-4)}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <button className={primary} onClick={() => codeDialog.current?.showModal()}>Zobrazit kód</button>
        <button className={secondary} onClick={edit}>Upravit</button>
        <button className="rounded-lg px-2 text-red-800" onClick={() => deleteDialog.current?.showModal()}>Odebrat</button>
      </div>
      <dialog ref={codeDialog} aria-label={`Karta ${card.store}`} className="m-auto w-[min(94vw,28rem)] rounded-3xl bg-white p-6 text-center backdrop:bg-emerald-950/60">
        <h3 className="break-words text-2xl font-bold">{card.store}</h3>
        {bits && (
          <svg aria-label="Čárový kód karty" role="img" className="mx-auto mt-4 w-full bg-white" viewBox={`-12 0 ${bits.length + 24} 40`} shapeRendering="crispEdges">
            {Array.from(bits, (bit, index) => bit === "1" ? <rect key={index} x={index} width="1" height="40" fill="#000" /> : null)}
          </svg>
        )}
        <p className="my-4 break-all font-mono text-lg text-black">{card.code}</p>
        <button className={secondary} onClick={() => codeDialog.current?.close()}>Zavřít</button>
      </dialog>
      <dialog ref={deleteDialog} aria-label="Odebrat kartu" className="m-auto w-[min(94vw,24rem)] rounded-2xl bg-white p-6 backdrop:bg-emerald-950/60">
        <h3 className="break-words text-xl font-bold">Odebrat kartu {card.store}?</h3>
        <form action={action} className="mt-4 flex flex-wrap gap-2">
          <input type="hidden" name="id" value={card.id} />
          <button className="rounded-xl bg-red-800 px-4 py-2 text-white disabled:opacity-50" disabled={pending}>Odebrat kartu</button>
          <button className={secondary} type="button" disabled={pending} onClick={() => deleteDialog.current?.close()}>Zrušit</button>
        </form>
        {message && <p role="status" className="mt-2">{message}</p>}
      </dialog>
    </article>
  );
}

export function Cards({ cards }: { cards: Card[] }) {
  const [editor, setEditor] = useState<Card | "new" | null>(null);
  return (
    <div className="space-y-4">
      {!editor && <button className={primary} onClick={() => setEditor("new")}>Přidat kartu</button>}
      {editor && <Editor key={editor === "new" ? "new" : editor.id} card={editor === "new" ? undefined : editor} close={() => setEditor(null)} />}
      {cards.length === 0 && !editor && <p>Zatím tu nemáš žádné věrnostní karty.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        {cards.map((card) => <CardTile key={card.id} card={card} edit={() => setEditor(card)} />)}
      </div>
    </div>
  );
}
