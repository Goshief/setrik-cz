export type AdminCommandHit = {
  id: string;
  type: "route" | "content" | "offer" | "store" | "category";
  title: string;
  subtitle: string;
  href: string;
};
