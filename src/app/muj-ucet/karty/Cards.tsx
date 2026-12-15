"use client";

import Image from "next/image";
import { getApprovedLogoPath } from "@/lib/retailerBranding";
import { useActionState, useEffect, useRef, useState } from "react";
import { removeCard, saveCard } from "./actions";
import { loyaltyBarcode } from "./barcode";
import { findCardPrograms, programForStore } from "./catalog";
import { ArrowUpRight, CreditCard, Ellipsis, Plus, ScanLine, Search, Upload, X } from "lucide-react";

type Card = { id: string; store: string; code: string; format: string };
const primary = "rounded-xl bg-emerald-800 px-4 py-2.5 font-semibold text-white disabled:opacity-50";
const secondary = "rounded-xl border border-emerald-200 px-4 py-2.5 font-semibold text-emerald-950";
const input = "mt-1.5 min-h-12 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-950 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-600/20";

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

function Editor({ card, program, close }: { card?: Card; program?: Selection; close: () => void }) {
  const [store, setStore] = useState(card?.store ?? program?.store ?? "");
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
    <form action={action} className="space-y-4 p-5 sm:p-7">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-2xl font-black tracking-tight">{card ? "Upravit kartu" : "Přidat kartu"}</h2>
        <button type="button" aria-label="Zavřít formulář" className="grid size-10 shrink-0 place-items-center rounded-full bg-slate-100" disabled={pending} onClick={close}>
          <X size={20} aria-hidden="true" />
        </button>
      </div>
      {program && (
        <div className={`flex items-center gap-3 rounded-2xl bg-gradient-to-br p-4 font-bold text-white ${passGradients[program.id]}`}>
          <StoreLogo id={program.id} /> {program.name}
        </div>
      )}
      <input type="hidden" name="id" value={card?.id ?? ""} />
      <label className={program ? "hidden" : "block text-sm font-semibold"}>Obchod
        <input name="store" className={input} required maxLength={60} value={store} onChange={(event) => setStore(event.target.value)} placeholder="Např. Albert" />
      </label>
      <label className="block text-sm font-semibold">Číslo karty
        <input name="code" className={input} required inputMode="numeric" maxLength={40} value={code} onChange={(event) => setCode(event.target.value)} />
      </label>
      <label className="block text-sm font-semibold">Typ kódu
        <select name="format" className={input} value={format} onChange={(event) => setFormat(event.target.value)}>
          <option value="number">Zobrazit číslo karty</option>
          <option value="ean13">EAN-13 (13 číslic)</option>
          <option value="ean8">EAN-8 (8 číslic)</option>
          <option value="upca">UPC-A (12 číslic)</option>
        </select>
      </label>
      {preview && <BarcodeImage bits={preview} />}
      <label className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-slate-800 focus-within:ring-2 focus-within:ring-emerald-600">
        <Upload size={17} aria-hidden="true" /> Načíst kód ze snímku
        <input type="file" accept="image/*" disabled={scanning || pending} className="sr-only"
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file) void scanImage(file);
          }} />
      </label>
      {(scanning || scanMessage) && <p role="status">{scanning ? "Načítám kód…" : scanMessage}</p>}
      <div className="flex flex-wrap gap-2">
        <button className={`flex-1 ${primary}`} disabled={pending || scanning}>{pending ? "Ukládám…" : "Uložit kartu"}</button>
        <button className={secondary} disabled={pending} type="button" onClick={close}>Zrušit</button>
      </div>
      {message && <p role="status">{message}</p>}
      {program?.url && (
        <a className="inline-flex items-center gap-2 text-sm font-semibold text-emerald-900 underline" href={program.url} target="_blank" rel="noopener noreferrer">
          Jak získat kartu u obchodníka <ArrowUpRight size={16} aria-hidden="true" />
        </a>
      )}
    </form>
  );
}

const passGradients: Record<string, string> = {
  albert: "from-[#151466] to-[#1459cf]",
  billa: "from-[#482c05] to-[#855a0c]",
  globus: "from-[#522808] to-[#a34611]",
  kaufland: "from-[#5a1224] to-[#a01736]",
  lidl: "from-[#132a65] to-[#125692]",
  penny: "from-[#481629] to-[#8d3341]",
  rossmann: "from-[#542121] to-[#963838]",
  tesco: "from-[#361538] to-[#74396a]",
  teta: "from-[#481b56] to-[#763d90]",
  dm: "from-[#243b68] to-[#285f80]",
};

function StoreLogo({ id }: { id: string }) {
  const src = getApprovedLogoPath(id);
  return src ? (
    <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-white p-0.5 ring-1 ring-black/5">
      <Image src={src} alt="" width={44} height={44} unoptimized className="size-11 object-contain" />
    </span>
  ) : null;
}

function CardTile({ card, edit }: { card: Card; edit: () => void }) {
  const codeDialog = useRef<HTMLDialogElement>(null);
  const deleteDialog = useRef<HTMLDialogElement>(null);
  const [message, action, pending] = useActionState(removeCard, "");
  const bits = loyaltyBarcode(card.code, card.format);

  const program = programForStore(card.store);
  const title = program?.name ?? card.store;
  const gradient = (program && passGradients[program.id]) || "from-emerald-950 to-emerald-800";

  return (
    <article>
      <div className={`relative isolate flex min-h-56 flex-col justify-between overflow-hidden rounded-[1.65rem] bg-gradient-to-br p-5 text-white shadow-sm sm:p-6 ${gradient}`}>
        <span aria-hidden="true" className="pointer-events-none absolute -right-20 -top-32 -z-10 size-80 rounded-full border border-white/20" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-48 -right-8 -z-10 size-80 rounded-full border border-white/20 bg-white/5" />
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="break-words text-2xl font-bold tracking-tight sm:text-3xl">{title}</h3>
            <p className="mt-2 text-sm tracking-wider text-white/90">•••• {card.code.slice(-4)}</p>
          </div>
          <details className="relative shrink-0">
            <summary aria-label={`Možnosti karty ${title}`} className="grid size-11 cursor-pointer list-none place-items-center rounded-full bg-white/15 hover:bg-white/25 [&::-webkit-details-marker]:hidden">
              <Ellipsis size={22} aria-hidden="true" />
            </summary>
            <div className="absolute right-0 top-full z-10 mt-2 w-36 rounded-xl bg-white p-1 text-slate-950 shadow-lg">
              <button type="button" className="block w-full rounded-lg px-3 py-2 text-left hover:bg-slate-100" onClick={(event) => {
                event.currentTarget.closest("details")?.removeAttribute("open");
                edit();
              }}>Upravit</button>
              <button type="button" className="block w-full rounded-lg px-3 py-2 text-left text-red-800 hover:bg-red-50" onClick={() => deleteDialog.current?.showModal()}>Odebrat</button>
            </div>
          </details>
        </div>
        <div className="mt-7 flex flex-wrap items-end justify-between gap-2">
          <button type="button" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-3.5 py-2.5 font-bold text-slate-950 shadow-sm hover:bg-slate-100" onClick={() => codeDialog.current?.showModal()}>
            <ScanLine size={19} aria-hidden="true" /> Zobrazit kód
          </button>
          {program && <StoreLogo id={program.id} />}
        </div>
      </div>
      <dialog ref={codeDialog} aria-label={`Karta ${title}`} className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-auto bg-white p-0 text-center text-slate-950 backdrop:bg-slate-950/70 sm:m-auto sm:h-auto sm:max-h-[90dvh] sm:w-[min(94vw,30rem)] sm:rounded-[1.65rem]">
        <div className="relative flex min-h-full flex-col items-center justify-center px-6 py-24 sm:min-h-80 sm:py-16">
          <button type="button" aria-label="Zavřít kód" className="absolute right-4 top-4 grid size-11 place-items-center rounded-full bg-slate-100 hover:bg-slate-200" onClick={() => codeDialog.current?.close()}>
            <X size={21} aria-hidden="true" />
          </button>
          <h3 className="break-words text-2xl font-bold">{title}</h3>
          {bits && <div className="mt-2 w-full"><BarcodeImage bits={bits} /></div>}
          <p className="mt-4 max-w-full break-all font-mono text-lg text-black">{card.code}</p>
        </div>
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

type Selection = { id: string; store: string; name: string; url?: string };
type EditorState = { type: "custom" } | { type: "program"; program: Selection } | { type: "edit"; card: Card };

export function Cards({ cards, rohlikLink }: { cards: Card[]; rohlikLink?: string }) {
  const [editor, setEditor] = useState<EditorState | null>(null);
  const editorDialog = useRef<HTMLDialogElement>(null);
  const searchField = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const visiblePrograms = findCardPrograms(query);

  useEffect(() => {
    const dialog = editorDialog.current;
    if (editor && dialog && !dialog.open) dialog.showModal();
    if (!editor && dialog?.open) dialog.close();
  }, [editor]);

  return (
    <div className="space-y-7">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <h1 className="text-4xl font-black tracking-tight text-slate-950 sm:text-5xl">Moje karty</h1>
        <button type="button" className={`inline-flex min-h-11 items-center justify-center gap-2 ${primary}`} onClick={() => searchField.current?.focus()}>
          <Plus size={19} aria-hidden="true" /> Přidat kartu
        </button>
      </header>
      <section aria-labelledby="saved-cards">
        <h2 id="saved-cards" className="sr-only">Uložené karty</h2>
        {cards.length ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {cards.map((card) => <CardTile key={card.id} card={card} edit={() => setEditor({ type: "edit", card })} />)}
          </div>
        ) : (
          <div className="relative isolate flex min-h-52 flex-col items-start justify-center overflow-hidden rounded-[1.65rem] bg-gradient-to-br from-emerald-950 to-teal-700 p-6 text-white sm:p-8">
            <span aria-hidden="true" className="pointer-events-none absolute -right-20 -top-32 -z-10 size-80 rounded-full border border-white/25" />
            <span aria-hidden="true" className="pointer-events-none absolute -bottom-48 -right-8 -z-10 size-80 rounded-full border border-white/25 bg-white/10" />
            <CreditCard className="mb-4 size-8" aria-hidden="true" />
            <h3 className="text-2xl font-bold tracking-tight">Tvoje první karta</h3>
            <p className="mt-2 text-emerald-50">Vyber obchod a ulož si kód k pokladně.</p>
          </div>
        )}
      </section>

      <dialog ref={editorDialog} aria-label="Formulář věrnostní karty"
        onClose={() => setEditor(null)}
        className="fixed inset-0 m-0 h-dvh max-h-none w-screen max-w-none overflow-auto bg-[#faf8f3] p-0 text-slate-950 backdrop:bg-slate-950/60 sm:m-auto sm:h-auto sm:max-h-[90dvh] sm:w-[min(94vw,32rem)] sm:rounded-[1.65rem]">
        {editor && <Editor key={editor.type === "edit" ? editor.card.id : editor.type === "program" ? editor.program.id : "custom"}
          card={editor.type === "edit" ? editor.card : undefined}
          program={editor.type === "program" ? editor.program : undefined}
          close={() => editorDialog.current?.close()} />}
      </dialog>

      <section aria-labelledby="card-programs" className="rounded-[1.65rem] border border-slate-200 bg-white/90 p-4 shadow-sm sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 id="card-programs" className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">Přidat kartu obchodu</h2>
          <button className="min-h-11 rounded-lg px-2 text-sm font-bold text-emerald-800 hover:bg-emerald-50" onClick={() => setEditor({ type: "custom" })}>Přidat vlastní kartu</button>
        </div>
        <label className="relative mb-3 block">
          <span className="sr-only">Vyhledat obchod</span>
          <Search size={18} aria-hidden="true" className="pointer-events-none absolute left-3 top-3.5 text-slate-500" />
          <input ref={searchField} type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Vyhledat obchod"
            className="min-h-11 w-full scroll-mt-32 rounded-xl border border-slate-200 bg-slate-50 py-2 pl-10 pr-3 text-slate-950 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/25" />
        </label>
        <div className="mb-3 flex flex-wrap gap-2" aria-label="Rychlý výběr obchodu">
          {["", "Albert", "BILLA", "Lidl", "Tesco"].map((filter) => (
            <button type="button" key={filter} aria-pressed={query === filter} onClick={() => setQuery(filter)}
              className={`min-h-10 rounded-full px-3.5 text-sm font-semibold ${query === filter ? "bg-emerald-100 text-emerald-950" : "bg-slate-100 text-slate-700 hover:bg-slate-200"}`}>
              {filter || "Vše"}
            </button>
          ))}
        </div>
        {visiblePrograms.length ? (
          <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2 sm:gap-3">
            {visiblePrograms.map((program) => (
              <li key={program.id}>
                <button type="button" aria-label={`Přidat kartu ${program.name}`} onClick={() => setEditor({ type: "program", program })}
                  className="group flex h-full min-h-[4.25rem] w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white px-3 py-2 text-left hover:border-emerald-300 hover:bg-emerald-50 focus-visible:outline-emerald-700">
                  <StoreLogo id={program.id} />
                  <span className="min-w-0 flex-1 break-words text-base font-semibold leading-tight text-slate-950">{program.name}</span>
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-950 group-hover:bg-emerald-200">
                    <Plus size={17} aria-hidden="true" />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p role="status" className="py-2 text-sm text-slate-600">Obchod jsme nenašli. Můžeš přidat vlastní kartu.</p>}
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
