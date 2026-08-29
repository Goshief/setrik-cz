/**
 * Viditelný stav během ověření admin session — nesmí zůstat jedinou odpovědí.
 */
export default function AdminLoading() {
  return (
    <div
      style={{ padding: 24, textAlign: "center", color: "#475569" }}
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      Ověřuji přístup do administrace…
    </div>
  );
}
