"use client";

import { useState, type ReactNode } from "react";
import styles from "./OfferCardImageWithFallback.module.css";

type Props = {
  primary: string | null | undefined;
  fallback?: string | null | undefined;
  alt: string;
  className?: string;
  loading?: "lazy" | "eager";
  decoding?: "async" | "auto" | "sync";
  placeholder: ReactNode;
  illustrativeLabel?: string;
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
): string | null {
  if (current === primary && fallback && fallback !== primary) return fallback;
  return null;
}

function ResilientOfferImage({
  primary,
  fallback,
  alt,
  className,
  loading,
  decoding,
  placeholder,
  illustrativeLabel,
}: Required<Pick<Props, "alt" | "loading" | "decoding" | "placeholder">> & {
  primary: string | null;
  fallback: string | null;
  className?: string;
  illustrativeLabel?: string;
}) {
  const [source, setSource] = useState<string | null>(primary ?? fallback);

  if (!source) return <>{placeholder}</>;

  const isIllustrativeFallback = source === fallback && source !== primary;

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
        loading={loading}
        decoding={decoding}
        onError={() => {
          setSource((current) =>
            current
              ? nextOfferImageSource(current, primary, fallback)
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
  alt,
  className,
  loading = "lazy",
  decoding = "async",
  placeholder,
  illustrativeLabel,
}: Props) {
  const p = normalizeOfferImageSource(primary);
  const f = normalizeOfferImageSource(fallback);

  return (
    <ResilientOfferImage
      key={`${p ?? ""}\u0000${f ?? ""}`}
      primary={p}
      fallback={f}
      alt={alt}
      className={className}
      loading={loading}
      decoding={decoding}
      placeholder={placeholder}
      illustrativeLabel={illustrativeLabel}
    />
  );
}
