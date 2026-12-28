"use client";

import { bakeryIllustration } from "@/lib/offerCategoryIllustration";

import { useState, type ReactNode } from "react";
import styles from "./OfferCardImageWithFallback.module.css";

type Props = {
  primary: string | null | undefined;
  fallback?: string | null | undefined;
  lastResort?: string | null | undefined;
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
  decoding?: "async" | "auto" | "sync";
  placeholder: ReactNode;
  illustrativeLabel?: string;
  width?: number;
  height?: number;
};

export function normalizeOfferImageSource(
  value: string | null | undefined,
): string | null {
  const source = value?.trim() ?? "";
  if (!source) return null;
  if (
    source.startsWith("/") &&
    !source.startsWith("//") &&
    !source.includes("\\")
  ) {
    return source;
  }
  try {
    const url = new URL(source);
    return url.protocol === "https:" && !url.username && !url.password
      ? url.toString()
      : null;
  } catch {
    return null;
  }
}

export function nextOfferImageSource(
  current: string,
  primary: string | null,
  fallback: string | null,
  lastResort: string | null = null,
): string | null {
  if (current === primary && fallback && fallback !== primary) return fallback;
  if (lastResort && current !== lastResort) return lastResort;
  return null;
}

function ResilientOfferImage({
  primary,
  fallback,
  lastResort,
  alt,
  className,
  loading,
  decoding,
  placeholder,
  illustrativeLabel,
  width,
  height,
}: Required<Pick<Props, "alt" | "loading" | "decoding" | "placeholder">> & {
  primary: string | null;
  fallback: string | null;
  lastResort: string | null;
  className?: string;
  illustrativeLabel?: string;
  width?: number;
  height?: number;
}) {
  const [source, setSource] = useState<string | null>(primary ?? fallback ?? lastResort);

  if (!source) return <>{placeholder}</>;

  const isIllustrativeFallback = (source === fallback && source !== primary) || source === lastResort;

  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- veřejné HTTPS URL s řízeným dvoustupňovým onError fallbackem */}
      <img
        src={source}
        alt={
          isIllustrativeFallback
            ? `Ilustrační obrázek produktu: ${alt}`
            : alt
        }
        className={className}
        width={width}
        height={height}
        loading={loading}
        decoding={decoding}
        onError={() => {
          setSource((current) =>
            current
              ? nextOfferImageSource(current, primary, fallback, lastResort)
              : null,
          );
        }}
      />
      {isIllustrativeFallback && illustrativeLabel ? (
        <span className={styles.illustrativeLabel}>
          {illustrativeLabel}
        </span>
      ) : null}
    </>
  );
}

/**
 * Vykreslí pouze URL povolené nadřazeným kontraktem důvěryhodnosti.
 * Bez povolené URL vrací explicitní placeholder předaný konkrétní plochou.
 */
export function OfferCardImageWithFallback({
  primary,
  fallback,
  lastResort,
  alt,
  className,
  loading = "lazy",
  decoding = "async",
  placeholder,
  illustrativeLabel,
  width,
  height,
}: Props) {
  const pastry = bakeryIllustration(alt);
  const original = normalizeOfferImageSource(primary);
  // A generic ingredient photo is misleading for chocolate-coated pastries.
  const p = pastry && original && /(?:cokolad|chocolate|\/(?:maslo|butter|dairy|syr|mleko|meat-fish)\.)/i.test(original) ? null : original;
  const f = pastry ?? normalizeOfferImageSource(fallback);
  const r = pastry ? null : normalizeOfferImageSource(lastResort);

  return (
    <ResilientOfferImage
      key={`${p ?? ""}\u0000${f ?? ""}\u0000${r ?? ""}`}
      primary={p}
      fallback={f}
      lastResort={r}
      alt={alt}
      className={className}
      width={width}
      height={height}
      loading={loading}
      decoding={decoding}
      placeholder={placeholder}
      illustrativeLabel={illustrativeLabel ?? (pastry ? "Ilustrační foto" : undefined)}
    />
  );
}
