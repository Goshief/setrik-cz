export const AUTH_UNAVAILABLE =
  "Přihlášení je dočasně nedostupné. Zkuste to prosím později.";

function errorDetails(error: unknown) {
  if (typeof error !== "object" || error === null) return {};
  return error as { status?: number; code?: string; message?: string };
}

export function authNeedsServerFallback(error: unknown): boolean {
  const { status, message } = errorDetails(error);
  return status === 0 || /failed to fetch|fetch failed|network request failed|load failed/i.test(message ?? "");
}

export function authFailureMessage(error: unknown, action: "login" | "signup" = "login"): string {
  const { status, code, message } = errorDetails(error);
  if (status === 402 || (status !== undefined && status >= 500) || authNeedsServerFallback(error)) {
    return AUTH_UNAVAILABLE;
  }
  if (status === 429) return "Příliš mnoho pokusů. Zkuste to za chvíli.";
  if (code === "email_not_confirmed" || message === "Email not confirmed") {
    return "Nejdřív potvrďte svůj e-mail pomocí odkazu ve schránce.";
  }
  if (code === "invalid_credentials" || message === "Invalid login credentials") {
    return "E-mail nebo heslo není správné.";
  }
  if (code === "weak_password") return "Zvolte silnější heslo.";
  return action === "signup"
    ? "Registrace se nepodařila. Zkontrolujte zadané údaje a zkuste to znovu."
    : "Přihlášení se nepodařilo. Zkuste to znovu.";
}

export function safeLoginDestination(value: string | null): string {
  if (value?.startsWith("/") && !value.startsWith("//") && !/[\\\s]/.test(value)) {
    return value;
  }
  return "/hledani";
}

export function registrationValidationMessage(password: string, confirmation: string): string | null {
  if (password.length < 6) return "Heslo musí mít alespoň 6 znaků.";
  if (password !== confirmation) return "Zadaná hesla se neshodují.";
  return null;
}
