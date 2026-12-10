import { formatDateCs } from "@/lib/offerDisplay";

type Input = {
  productName: string;
  currentPrice: number;
  targetPrice: number;
  storeName?: string | null;
  imageUrl?: string | null;
  validTo?: string | null;
};

const price = new Intl.NumberFormat("cs-CZ", {
  style: "currency", currency: "CZK", minimumFractionDigits: 0, maximumFractionDigits: 2,
});

export function priceAlertNotification(input: Input) {
  const { productName, currentPrice, targetPrice, storeName, imageUrl, validTo } = input;
  const demo = /\s*[–-]\s*ukázka, fiktivní cena$/iu.test(productName);
  const name = productName.replace(/\s*[–-]\s*ukázka, fiktivní cena$/iu, "");
  const title = storeName === "Lidl"
    ? `${name} v Lidlu za ${price.format(currentPrice)}`
    : [name, storeName, price.format(currentPrice)].filter(Boolean).join(" · ");
  const validity = validTo ? `Platí do ${formatDateCs(validTo)}` : null;
  const footer = [validity, demo ? "Ukázková nabídka" : null].filter(Boolean).join(" · ");
  return {
    title,
    options: {
      icon: imageUrl || "/setrik-pwa-logo.svg",
      body: [`Tvůj limit ${price.format(targetPrice)}`, footer].filter(Boolean).join("\n"),
    },
  };
}
