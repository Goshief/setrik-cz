export type AdminAccount = {
  id: string;
  email: string | null;
  registeredAt: string;
  confirmedAt: string | null;
  lastSignInAt: string | null;
};

type AuthAccount = {
  id: string;
  email?: string;
  created_at: string;
  email_confirmed_at?: string;
  last_sign_in_at?: string;
};

export function toAdminAccount(user: AuthAccount): AdminAccount {
  return {
    id: user.id,
    email: user.email ?? null,
    registeredAt: user.created_at,
    confirmedAt: user.email_confirmed_at ?? null,
    lastSignInAt: user.last_sign_in_at ?? null,
  };
}

export function filterAdminAccounts(accounts: AdminAccount[], query: string, unconfirmedOnly: boolean) {
  const search = query.trim().toLowerCase();
  return accounts.filter((account) =>
    (!search || account.email?.toLowerCase().includes(search)) &&
    (!unconfirmedOnly || Boolean(account.email && !account.confirmedAt)),
  );
}

export function summarizeAdminAccounts(accounts: AdminAccount[], days: number, now = Date.now()) {
  const cutoff = now - days * 24 * 60 * 60 * 1000;
  function inPeriod(value: string | null) {
    const timestamp = value ? Date.parse(value) : NaN;
    return timestamp >= cutoff && timestamp <= now;
  }

  return {
    registrations: accounts.filter((account) => inPeriod(account.registeredAt)).length,
    confirmations: accounts.filter((account) => inPeriod(account.confirmedAt)).length,
  };
}
