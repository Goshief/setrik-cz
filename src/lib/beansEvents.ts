/** Globální signál pro obnovení zrnek po akci mimo /zrnka (např. sledované). */
export const BEANS_REFRESH_EVENT = "setrik-beans-refresh";

export function dispatchBeansRefresh(): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(BEANS_REFRESH_EVENT));
}
