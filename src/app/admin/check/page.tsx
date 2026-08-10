import { requireAdminPage } from "@/lib/admin-guard";

export default async function AdminCheckPage() {
  const { user } = await requireAdminPage("/admin/check");

  return (
    <main style={{ padding: 24, display: "grid", gap: 12 }}>
      <h1>Admin check</h1>
      <p data-testid="admin-check-status">OK</p>
      <dl>
        <dt>User ID</dt>
        <dd data-testid="admin-check-user-id">{user.id}</dd>
        <dt>Email</dt>
        <dd data-testid="admin-check-email">{user.email ?? ""}</dd>
      </dl>
    </main>
  );
}
