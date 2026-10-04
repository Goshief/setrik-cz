export type AdminChangeInput = {
  actorEmail: string | null;
  entityType: "leaflet" | "offer" | "branch" | "admin" | "promo";
  entityId: string;
  action: string;
  beforeValue: Record<string, unknown> | null;
  afterValue: Record<string, unknown> | null;
};

type ChangeWriter = {
  from: (table: string) => {
    insert: (row: Record<string, unknown>) => {
      select: (columns: string) => {
        single: () => PromiseLike<{ data: { id?: string } | null; error: { message?: string } | null }>;
      };
    };
  };
};

export async function recordAdminChange(supabase: unknown, input: AdminChangeInput): Promise<string | null> {
  const inserted = await (supabase as ChangeWriter)
    .from("admin_change_log")
    .insert({
      actor_email: input.actorEmail,
      entity_type: input.entityType,
      entity_id: input.entityId,
      action: input.action,
      before_value: input.beforeValue,
      after_value: input.afterValue,
    })
    .select("id")
    .single();
  if (inserted.error || !inserted.data?.id) return null;
  return inserted.data.id;
}
