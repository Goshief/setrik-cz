import type { Metadata } from "next";

export const NO_INDEX_ROBOTS = {
  index: false,
  follow: false,
  googleBot: {
    index: false,
    follow: false,
  },
} as const;

export function buildNoIndexMetadata(
  title: string,
  description?: string,
): Metadata {
  return {
    title,
    description,
    robots: NO_INDEX_ROBOTS,
  };
}
