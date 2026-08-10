"use client";

import Link from "next/link";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type RefObject,
} from "react";
import {
  scheduleSearchSuggestionRequest,
  suggestionUiEvent,
} from "@/lib/searchSuggestionClient";
import type { SearchSuggestion } from "@/lib/searchSuggestions";
import styles from "./SearchAutocompleteInput.module.css";

type Props = {
  id: string;
  name?: string;
  defaultValue: string;
  placeholder: string;
  className: string;
  inputRef?: RefObject<HTMLInputElement | null>;
};

export function SearchAutocompleteInput({
  id,
  name = "q",
  defaultValue,
  placeholder,
  className,
  inputRef,
}: Props) {
  const [value, setValue] = useState(defaultValue);
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const ownRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = `${useId().replace(/:/g, "")}-suggestions`;
  const ref = inputRef ?? ownRef;

  useEffect(() => {
    return scheduleSearchSuggestionRequest(value, (next) => {
      setSuggestions(next);
      setOpen(next.length > 0);
    });
  }, [value]);

  return (
    <div
      ref={rootRef}
      className={styles.wrap}
      onBlur={(event) => {
        if (!rootRef.current?.contains(event.relatedTarget as Node | null)) {
          setOpen(false);
        }
      }}
    >
      <input
        ref={ref}
        id={id}
        name={name}
        type="search"
        value={value}
        placeholder={placeholder}
        className={`${className} ${styles.input}`}
        autoComplete="off"
        enterKeyHint="search"
        role="combobox"
        aria-autocomplete="list"
        aria-controls={listId}
        aria-expanded={open && suggestions.length > 0}
        onChange={(event) => {
          const next = event.currentTarget.value;
          setValue(next);
          if (next.trim().length < 2) {
            setSuggestions([]);
            setOpen(false);
          }
        }}
        onFocus={() => setOpen(suggestions.length > 0)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            setOpen(
              suggestionUiEvent(
                { open, navigateTo: null },
                { type: "escape" },
              ).open,
            );
          }
        }}
      />

      {open && suggestions.length > 0 ? (
        <ul id={listId} role="listbox" className={styles.list}>
          {suggestions.map((suggestion) => (
            <li key={suggestion.id} role="option" aria-selected="false">
              <Link
                href={suggestion.href}
                className={styles.link}
                onClick={() =>
                  setOpen(
                    suggestionUiEvent(
                      { open, navigateTo: null },
                      { type: "suggestion-click", href: suggestion.href },
                    ).open,
                  )
                }
              >
                {suggestion.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- veřejná URL Supabase Storage
                  <img
                    src={suggestion.imageUrl}
                    alt=""
                    className={styles.image}
                    width={42}
                    height={42}
                  />
                ) : (
                  <span className={styles.imagePlaceholder} aria-hidden="true">
                    —
                  </span>
                )}
                <span className={styles.main}>
                  <span className={styles.name}>{suggestion.name}</span>
                  <span className={styles.meta}>
                    {suggestion.store}
                    {suggestion.pack ? ` · ${suggestion.pack}` : ""}
                  </span>
                </span>
                <span className={styles.price}>{suggestion.price} Kč</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
