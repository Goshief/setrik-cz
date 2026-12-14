import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Přihlášení",
  description: "Účet Šetřík — synchronizace sledovaných produktů",
};

export default function PrihlaseniLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <div data-auth-screen>{children}</div>;
}
