"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { removeCard, saveCard } from "./actions";
import { loyaltyBarcode } from "./barcode";
import { programs } from "./catalog";
import { ArrowUpRight, CreditCard, Plus } from "lucide-react";

type Card = { id: string; store: string; code: string; format: string };
const primary = "rounded-xl bg-emerald-800 px-4 py-2.5 font-semibold text-white disabled:opacity-50";
const secondary = "rounded-xl border border-emerald-200 px-4 py-2.5 font-semibold text-emerald-950";
const input = "mt-1 w-full rounded-lg border border-slate-300 bg-white p-2.5";

const scanFormats: Record<string, string> = { ean_13: "ean13", ean_8: "ean8", upc_a: "upca" };
type ImageBarcodeDetector = new (options: { formats: string[] }) => {
  detect(image: ImageBitmap): Promise<Array<{ rawValue: string; format: string }>>;
};

function BarcodeImage({ bits }: { bits: string }) {
  return (
    <svg aria-label="Čárový kód karty" role="img" className="mx-auto mt-4 w-full max-w-sm bg-white" viewBox={`-12 0 ${bits.length + 24} 40`} shapeRendering="crispEdges">
      {Array.from(bits, (bit, index) => bit === "1" ? <rect key={index} x={index} width="1" height="40" fill="#000" /> : null)}
    </svg>
  );
}

function Editor({ card, storeName, close }: { card?: Card; storeName?: string; close: () => void }) {
  const [store, setStore] = useState(card?.store ?? storeName ?? "");
  const [code, setCode] = useState(card?.code ?? "");
  const [format, setFormat] = useState(card?.format ?? "number");
  const [scanMessage, setScanMessage] = useState("");
  const [scanning, setScanning] = useState(false);
  const preview = loyaltyBarcode(code.replace(/\s/g, ""), format);

  async function scanImage(file: File) {
    const detector = (window as Window & { BarcodeDetector?: ImageBarcodeDetector }).BarcodeDetector;
    if (!detector) {
      setScanMessage("Tento prohlížeč kód ze snímku nepřečte. Zadej číslo ručně.");
      return;
    }
    setScanning(true);
    setScanMessage("");
    try {
      const bitmap = await createImageBitmap(file);
      try {
        const results = await new detector({ formats: Object.keys(scanFormats) }).detect(bitmap);
        const match = results.length === 1 ? results[0] : undefined;
        if (!match || !loyaltyBarcode(match.rawValue, scanFormats[match.format])) {
          setScanMessage("Použij snímek s jedním čitelným kódem EAN nebo UPC, případně zadej číslo ručně.");
          return;
        }
        setCode(match.rawValue);
        setFormat(scanFormats[match.format]);
        setScanMessage("Kód načten. Zkontroluj číslo a ulož kartu.");
      } finally {
        bitmap.close();
      }
    } catch {
      setScanMessage("Obrázek se nepodařilo přečíst. Číslo můžeš zadat ručně.");
    } finally {
      setScanning(false);
    }
  }

  const [message, action, pending] = useActionState(async (state: string, form: FormData) => {
    const result = await saveCard(state, form);
    if (result === "Karta uložena.") close();
    return result;
  }, "");

  return (
    <form action={action} className="space-y-3 rounded-2xl border border-emerald-200 bg-white p-5">
      <h2 className="text-xl font-bold">{card ? "Upravit kartu" : storeName ? `Přidat kartu · ${storeName}` : "Přidat vlastní kartu"}</h2>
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
      {preview && <BarcodeImage bits={preview} />}
      <label className="block text-sm font-medium">
        Načíst EAN nebo UPC ze snímku karty
        <input type="file" accept="image/*" disabled={scanning || pending} className="mt-1 block max-w-full text-sm"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void scanImage(file);
          }} />
      </label>
      {(scanning || scanMessage) && <p role="status">{scanning ? "Načítám kód…" : scanMessage}</p>}
      <div className="flex flex-wrap gap-2">
        <button className={primary} disabled={pending || scanning}>{pending ? "Ukládám…" : "Uložit kartu"}</button>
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
        {bits && <BarcodeImage bits={bits} />}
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

type Selection = { store: string; name: string; url?: string };
type EditorState = { type: "custom" } | { type: "program"; program: Selection } | { type: "edit"; card: Card };

export function Cards({ cards, rohlikLink }: { cards: Card[]; rohlikLink?: string }) {
  const [editor, setEditor] = useState<EditorState | null>(null);
  const editorSection = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!editor) return;
    editorSection.current?.scrollIntoView({ block: "start" });
    editorSection.current?.focus({ preventScroll: true });
  }, [editor]);

  return (
    <div className="space-y-8">
      <section aria-labelledby="saved-cards">
        <h2 id="saved-cards" className="mb-3 text-xl font-bold text-emerald-950">Uložené karty</h2>
        {cards.length ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {cards.map((card) => <CardTile key={card.id} card={card} edit={() => setEditor({ type: "edit", card })} />)}
          </div>
        ) : (
          <div className="flex items-center gap-4 rounded-3xl border border-dashed border-emerald-300 bg-emerald-50 p-5 sm:p-6">
            <CreditCard className="size-8 shrink-0 text-emerald-700" aria-hidden="true" />
            <p className="text-emerald-950">Zatím nemáš uloženou kartu. Vyber obchod a přidej její číslo.</p>
          </div>
        )}
      </section>

      <section ref={editorSection} tabIndex={-1} aria-label="Formulář věrnostní karty" className="scroll-mt-32 rounded-2xl focus:outline-none" hidden={!editor}>
        {editor && (
          <>
            <Editor key={editor.type === "edit" ? editor.card.id : editor.type === "program" ? editor.program.store : "custom"}
              card={editor.type === "edit" ? editor.card : undefined}
              storeName={editor.type === "program" ? editor.program.store : undefined}
              close={() => setEditor(null)} />
            {editor.type === "program" && editor.program.url && (
              <a className="mt-3 inline-flex items-center gap-2 font-semibold text-emerald-900 underline"
                href={editor.program.url} target="_blank" rel="noopener noreferrer">
                Jak získat kartu u obchodníka <ArrowUpRight size={16} aria-hidden="true" />
              </a>
            )}
          </>
        )}
      </section>

      <section aria-labelledby="card-programs">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 id="card-programs" className="text-xl font-bold text-emerald-950">Přidat kartu obchodu</h2>
          <button className={secondary} onClick={() => setEditor({ type: "custom" })}>Přidat vlastní kartu</button>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {programs.map((program) => (
            <button key={program.id} type="button" onClick={() => setEditor({ type: "program", program })}
              className="flex min-h-16 items-center gap-3 rounded-2xl border border-emerald-100 bg-white p-3 text-left hover:border-emerald-400 hover:bg-emerald-50 focus-visible:outline-emerald-700">
              <span aria-hidden="true" className={`grid size-10 shrink-0 place-items-center rounded-xl text-sm font-bold ${program.color}`}>{program.mark}</span>
              <span className="min-w-0 flex-1 font-semibold text-emerald-950">{program.name}</span>
              <Plus className="size-5 shrink-0 text-emerald-700" aria-hidden="true" />
            </button>
          ))}
        </div>
      </section>

      {rohlikLink && (
        <aside aria-labelledby="partner-rohlik" className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-emerald-200 bg-emerald-50 p-5">
          <div>
            <h2 id="partner-rohlik" className="text-lg font-bold text-emerald-950">Rohlík.cz</h2>
            <p className="text-sm text-emerald-950">Partnerský odkaz · Šetřík může získat provizi.</p>
          </div>
          <a className={`inline-flex items-center gap-2 ${primary}`} href={rohlikLink} target="_blank" rel="sponsored noopener noreferrer">
            Nakoupit poprvé na Rohlíku <ArrowUpRight size={16} aria-hidden="true" />
          </a>
        </aside>
      )}
    </div>
  );
}
