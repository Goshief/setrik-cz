"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { X } from "lucide-react";
import {
  LocationMap,
  type NearbyStore,
} from "@/components/LocationMap";
import type { MapySuggestion } from "@/lib/locationApi";
import {
  readLocationPreferences,
  writeLocationPreferences,
  type LocationPreferencesValue,
} from "@/lib/locationPreferences";
import { formatStoreDisplayName } from "@/lib/storeDisplayName";
import styles from "./LocationPicker.module.css";

type Props = {
  onClose?: () => void;
  modal?: boolean;
};

type LoadState = "idle" | "loading" | "ready" | "error";

function formatDistance(distance: number): string {
  return `${distance < 10 ? distance.toFixed(1) : Math.round(distance)} km`;
}

function formatAddress(store: NearbyStore): string {
  return [store.address_line, store.postal_code, store.city]
    .map((part) => String(part ?? "").trim())
    .filter(Boolean)
    .join(", ");
}

export function LocationPicker({ onClose, modal = false }: Props) {
  const [draft, setDraft] = useState<LocationPreferencesValue>(
    readLocationPreferences,
  );
  const [query, setQuery] = useState(() => readLocationPreferences().label);
  const [suggestions, setSuggestions] = useState<MapySuggestion[]>([]);
  const [suggestState, setSuggestState] = useState<LoadState>("idle");
  const [suggestError, setSuggestError] = useState("");
  const [activeSuggestion, setActiveSuggestion] = useState(-1);
  const [stores, setStores] = useState<NearbyStore[]>([]);
  const [storeState, setStoreState] = useState<LoadState>(() => {
    const saved = readLocationPreferences();
    return saved.latitude != null && saved.longitude != null
      ? "loading"
      : "idle";
  });
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const listboxId = useId();

  useEffect(() => {
    if (!modal) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    inputRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [modal]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2 || trimmed === draft.label) {
      return;
    }

    const controller = new AbortController();
    const timeout = window.setTimeout(() => {
      setSuggestState("loading");
      setSuggestError("");
      void fetch(`/api/location/suggest?q=${encodeURIComponent(trimmed)}`, {
        signal: controller.signal,
        headers: { Accept: "application/json" },
      })
        .then(async (response) => {
          const body = (await response.json()) as {
            suggestions?: MapySuggestion[];
            error?: string;
          };
          if (!response.ok) throw new Error(body.error);
          setSuggestions(body.suggestions ?? []);
          setActiveSuggestion(-1);
          setSuggestState("ready");
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          setSuggestions([]);
          setSuggestError(
            error instanceof Error && error.message
              ? error.message
              : "Vyhledávání se nepodařilo.",
          );
          setSuggestState("error");
        });
    }, 300);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query, draft.label]);

  useEffect(() => {
    if (draft.latitude == null || draft.longitude == null) {
      return;
    }
    const controller = new AbortController();
    const params = new URLSearchParams({
      lat: String(draft.latitude),
      lng: String(draft.longitude),
      radiusKm: String(draft.radiusKm),
    });
    void fetch(`/api/location/nearby-stores?${params}`, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    })
      .then(async (response) => {
        const body = (await response.json()) as {
          stores?: NearbyStore[];
          error?: string;
        };
        if (!response.ok) throw new Error(body.error);
        setStores(body.stores ?? []);
        setSelectedStoreId((current) =>
          current && body.stores?.some((store) => String(store.id) === current)
            ? current
            : null,
        );
        setStoreState("ready");
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setStores([]);
          setStoreState("error");
        }
      });
    return () => controller.abort();
  }, [draft.latitude, draft.longitude, draft.radiusKm]);

  const selectSuggestion = (suggestion: MapySuggestion) => {
    setStoreState("loading");
    setDraft((current) => ({
      ...current,
      latitude: suggestion.latitude,
      longitude: suggestion.longitude,
      label: suggestion.label,
      city: suggestion.city,
      postcode: suggestion.postcode,
    }));
    setQuery(suggestion.label);
    setSuggestions([]);
    setSuggestState("idle");
    setActiveSuggestion(-1);
  };

  const locate = () => {
    if (!navigator.geolocation) {
      setSuggestError("Prohlížeč neumí určit polohu.");
      setSuggestState("error");
      return;
    }
    setSuggestState("loading");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const label = "Aktuální poloha zařízení";
        setStoreState("loading");
        setDraft((current) => ({
          ...current,
          latitude: coords.latitude,
          longitude: coords.longitude,
          label,
          city: "",
          postcode: "",
        }));
        setQuery(label);
        setSuggestions([]);
        setSuggestState("idle");
      },
      () => {
        setSuggestError(
          "Polohu se nepodařilo zjistit. Vyhledejte město nebo adresu.",
        );
        setSuggestState("error");
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 },
    );
  };

  const selectStore = useCallback((id: string) => {
    setSelectedStoreId(id);
    panelRef.current
      ?.querySelector<HTMLElement>(`[data-store-id="${id}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, []);

  const confirm = () => {
    if (draft.latitude == null || draft.longitude == null) return;
    writeLocationPreferences(draft);
    onClose?.();
  };

  const handleDialogKeyDown = (event: React.KeyboardEvent) => {
    if (!modal) return;
    if (event.key === "Escape") {
      event.preventDefault();
      onClose?.();
      return;
    }
    if (event.key !== "Tab" || !panelRef.current) return;
    const focusable = panelRef.current.querySelectorAll<HTMLElement>(
      'button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])',
    );
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const content = (
    <div
      ref={panelRef}
      className={modal ? styles.dialog : styles.inline}
      role={modal ? "dialog" : undefined}
      aria-modal={modal || undefined}
      aria-labelledby="location-picker-title"
      onKeyDown={handleDialogKeyDown}
    >
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>Nákupní oblast</p>
          <h1 id="location-picker-title">Tvoje lokace</h1>
        </div>
        {onClose ? (
          <button
            type="button"
            className={styles.close}
            onClick={onClose}
            aria-label="Zavřít výběr polohy"
          >
            <X aria-hidden="true" />
          </button>
        ) : null}
      </header>

      <div className={styles.body}>
        <section className={styles.controls} aria-label="Nastavení polohy">
          <div className={styles.searchWrap}>
            <label htmlFor={`${listboxId}-input`}>Město nebo adresa</label>
            <input
              ref={inputRef}
              id={`${listboxId}-input`}
              role="combobox"
              aria-autocomplete="list"
              aria-expanded={suggestions.length > 0}
              aria-controls={listboxId}
              aria-activedescendant={
                activeSuggestion >= 0
                  ? `${listboxId}-${activeSuggestion}`
                  : undefined
              }
              value={query}
              placeholder="Hledat město nebo adresu…"
              autoComplete="off"
              onChange={(event) => {
                setQuery(event.target.value);
                if (event.target.value !== draft.label) {
                  setSuggestions([]);
                  setSuggestState("idle");
                  setSuggestError("");
                  setStores([]);
                  setStoreState("idle");
                  setSelectedStoreId(null);
                  setDraft((current) => ({
                    ...current,
                    latitude: null,
                    longitude: null,
                    label: "",
                  }));
                }
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown" && suggestions.length) {
                  event.preventDefault();
                  setActiveSuggestion((current) =>
                    Math.min(current + 1, suggestions.length - 1),
                  );
                } else if (event.key === "ArrowUp" && suggestions.length) {
                  event.preventDefault();
                  setActiveSuggestion((current) => Math.max(current - 1, 0));
                } else if (
                  event.key === "Enter" &&
                  activeSuggestion >= 0
                ) {
                  event.preventDefault();
                  selectSuggestion(suggestions[activeSuggestion]);
                } else if (event.key === "Escape") {
                  setSuggestions([]);
                  setActiveSuggestion(-1);
                }
              }}
            />
            {suggestions.length ? (
              <ul id={listboxId} role="listbox" className={styles.suggestions}>
                {suggestions.map((suggestion, index) => (
                  <li
                    id={`${listboxId}-${index}`}
                    key={suggestion.id}
                    role="option"
                    aria-selected={index === activeSuggestion}
                  >
                    <button
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => selectSuggestion(suggestion)}
                    >
                      {suggestion.label}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className={styles.searchStatus} aria-live="polite">
              {suggestState === "loading"
                ? "Vyhledávám…"
                : suggestState === "error"
                  ? suggestError
                  : suggestState === "ready" && suggestions.length === 0
                    ? "Nenalezeny žádné odpovídající lokace."
                    : ""}
            </div>
          </div>

          <button type="button" className={styles.locate} onClick={locate}>
            Použít moji aktuální polohu
          </button>

          <div className={styles.radius}>
            <div>
              <label htmlFor={`${listboxId}-radius`}>Vzdálenost</label>
              <output htmlFor={`${listboxId}-radius`}>
                {draft.radiusKm.toLocaleString("cs-CZ")} km
              </output>
            </div>
            <input
              id={`${listboxId}-radius`}
              type="range"
              min="0.1"
              max="50"
              step="0.1"
              value={draft.radiusKm}
              onChange={(event) => {
                if (draft.latitude != null && draft.longitude != null) {
                  setStoreState("loading");
                }
                setDraft((current) => ({
                  ...current,
                  radiusKm: Number(event.target.value),
                }));
              }}
            />
            <div className={styles.rangeLabels} aria-hidden="true">
              <span>0,1 km</span>
              <span>50 km</span>
            </div>
          </div>

          <section className={styles.nearby} aria-labelledby="nearby-title">
            <h2 id="nearby-title">Obchody v okolí ({stores.length})</h2>
            <div className={styles.storeStatus} aria-live="polite">
              {draft.latitude == null || draft.longitude == null
                ? "Nejprve vyberte město nebo adresu."
                : storeState === "loading"
                  ? "Načítám aktivní pobočky…"
                  : storeState === "error"
                    ? "Obchody v okolí se nepodařilo načíst."
                    : storeState === "ready" && stores.length === 0
                      ? "V nastaveném okruhu nemáme žádné aktivní pobočky."
                      : ""}
            </div>
            {stores.length ? (
              <ul className={styles.storeList}>
                {stores.map((store) => {
                  const id = String(store.id);
                  const selected = id === selectedStoreId;
                  return (
                    <li key={id}>
                      <button
                        type="button"
                        data-store-id={id}
                        className={selected ? styles.storeSelected : styles.store}
                        aria-pressed={selected}
                        onClick={() => selectStore(id)}
                      >
                        <span>
                          <strong>
                            {formatStoreDisplayName(store.retailer_id)}
                          </strong>
                          <b>{store.branch_name || "Pobočka"}</b>
                          <small>{formatAddress(store)}</small>
                        </span>
                        <em>{formatDistance(store.distanceKm)}</em>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </section>
        </section>

        <LocationMap
          latitude={draft.latitude}
          longitude={draft.longitude}
          radiusKm={draft.radiusKm}
          stores={stores}
          selectedStoreId={selectedStoreId}
          onSelectStore={selectStore}
        />
      </div>

      <footer className={styles.footer}>
        <p aria-live="polite">
          {draft.label || "Vyberte lokaci pro nabídky a plán nákupu."}
        </p>
        <button
          type="button"
          onClick={confirm}
          disabled={draft.latitude == null || draft.longitude == null}
        >
          Potvrdit lokaci
        </button>
      </footer>
    </div>
  );

  return modal ? (
    <div className={styles.backdrop} onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose?.();
    }}>
      {content}
    </div>
  ) : (
    content
  );
}
