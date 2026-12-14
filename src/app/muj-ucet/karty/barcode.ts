const left = ["0001101", "0011001", "0010011", "0111101", "0100011", "0110001", "0101111", "0111011", "0110111", "0001011"];
const parity = ["LLLLLL", "LLGLGG", "LLGGLG", "LLGGGL", "LGLLGG", "LGGLLG", "LGGGLL", "LGLGLG", "LGLGGL", "LGGLGL"];
const invert = (bits: string) => bits.replace(/[01]/g, (bit) => bit === "0" ? "1" : "0");

export function loyaltyBarcode(code: string, format: string): string | null {
  const size = format === "ean13" ? 13 : format === "upca" ? 12 : format === "ean8" ? 8 : 0;
  if (!size || code.length !== size || !/^\d+$/.test(code)) return null;
  const digits = Array.from(code, Number);
  const sum = digits.slice(0, -1).reverse().reduce((total, digit, index) => total + digit * (index % 2 ? 1 : 3), 0);
  if ((10 - sum % 10) % 10 !== digits[size - 1]) return null;

  if (size === 8) {
    return "101" + digits.slice(0, 4).map((digit) => left[digit]).join("") +
      "01010" + digits.slice(4).map((digit) => invert(left[digit])).join("") + "101";
  }
  if (size === 12) digits.unshift(0);
  const leftBits = digits.slice(1, 7).map((digit, index) => parity[digits[0]][index] === "L"
    ? left[digit]
    : Array.from(invert(left[digit])).reverse().join(""));
  return "101" + leftBits.join("") + "01010" + digits.slice(7).map((digit) => invert(left[digit])).join("") + "101";
}
