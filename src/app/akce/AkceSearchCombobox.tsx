"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import {
  AKCE_SUGGESTION_DEBOUNCE_MS,
  AKCE_SUGGESTION_MIN_CHARS,
  buildAkceSuggestionHref,
  findAkceSearchSuggestions,
  normalizeAkceSearchText,
  reduceAkceComboboxKey,
  type AkceSearchSuggestionOption,
} from "@/lib/akceSearchSuggestions";
import styles from "./AkceSearchCombobox.module.css";

type Props = {
  id: string;
  name?: string;
  defaultValue: string;
  placeholder: string;
  options: AkceSearchSuggestionOption[];
  currentQueryString: string;
};

export function AkceSearchCombobox({
  id,
  name = "q",
  defaultValue,
  placeholder,
  options,
  currentQueryString,
}: Props) {
  const router = useRouter();
  const rootRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const revisionRef = useRef(0);
  const listId = `${useId().replace(/:/g, "")}-akce-suggestions`;
  const statusId = `${listId}-status`;
  const [value, setValue] = useState(defaultValue);
  const [suggestions, setSuggestions] = useState<
    AkceSearchSuggestionOption[]
  >([]);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  useEffect(() => {
    const revision = ++revisionRef.current;
    const normalized = normalizeAkceSearchText(value);
    if (normalized.length < AKCE_SUGGESTION_MIN_CHARS) {
      return;
    }

    const timer = window.setTimeout(() => {
      if (revision !== revisionRef.current) return;
      const next = findAkceSearchSuggestions(options, value);
      setSuggestions(next);
      setOpen(
        next.length > 0 && document.activeElement === inputRef.current,
      );
      setActiveIndex(-1);
    }, AKCE_SUGGESTION_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [options, value]);

  useEffect(() => {
    const closeOnOutsidePointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () =>
      document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, []);

  const selectSuggestion = (suggestion: AkceSearchSuggestionOption) => {
    setValue(suggestion.value);
    setOpen(false);
    setActiveIndex(-1);
    router.push(buildAkceSuggestionHref(currentQueryString, suggestion.value));
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const next = reduceAkceComboboxKey(
      { open, activeIndex },
      event.key,
      suggestions.length,
    );
    if (next.preventDefault) event.preventDefault();
    if (next.selectActive) {
      const selected = suggestions[activeIndex];
      if (selected) selectSuggestion(selected);
      return;
    }
    setOpen(next.open);
    setActiveIndex(next.activeIndex);
  };

  const activeOptionId =
    open && activeIndex >= 0 ? `${listId}-option-${activeIndex}` : undefined;

  return (
    <div ref={rootRef} className={styles.root}>
      <input
        ref={inputRef}
        id={id}
        name={name}
        type="search"
        value={value}
        placeholder={placeholder}
        autoComplete="off"
        enterKeyHint="search"
        role="combobox"
        aria-autocomplete="list"
        aria-controls={listId}
        aria-expanded={open}
        aria-activedescendant={activeOptionId}
        aria-describedby={statusId}
        onChange={(event) => {
          const nextValue = event.currentTarget.value;
          setValue(nextValue);
          if (
            normalizeAkceSearchText(nextValue).length <
            AKCE_SUGGESTION_MIN_CHARS
          ) {
            revisionRef.current += 1;
            setSuggestions([]);
            setOpen(false);
            setActiveIndex(-1);
          }
        }}
        onFocus={() => {
          if (
            normalizeAkceSearchText(value).length >=
              AKCE_SUGGESTION_MIN_CHARS &&
            suggestions.length > 0
          ) {
            setOpen(true);
          }
        }}
        onKeyDown={onKeyDown}
      />

      {open && suggestions.length > 0 ? (
        <ul id={listId} role="listbox" className={styles.list}>
          {suggestions.map((suggestion, index) => {
            const active = index === activeIndex;
            return (
              <li
                id={`${listId}-option-${index}`}
                key={suggestion.normalized}
                role="option"
                aria-selected={active}
                className={`${styles.option} ${
                  active ? styles.optionActive : ""
                }`}
                onPointerDown={(event) => event.preventDefault()}
                onPointerMove={() => setActiveIndex(index)}
                onClick={() => selectSuggestion(suggestion)}
              >
                {suggestion.value}
              </li>
            );
          })}
        </ul>
      ) : null}

      <span id={statusId} className={styles.status} aria-live="polite">
        {open
          ? `${suggestions.length} návrhů. Použijte šipky nahoru a dolů.`
          : ""}
      </span>
    </div>
  );
}
