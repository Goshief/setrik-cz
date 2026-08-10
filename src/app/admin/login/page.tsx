import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/authRedirect";

type AdminLoginPageProps = {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

function firstQueryValue(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? "";
  return value ?? "";
}

export default async function AdminLoginPage({
  searchParams,
}: AdminLoginPageProps) {
  const params = searchParams ? await searchParams : undefined;
  const next = safeNextPath(firstQueryValue(params?.next));
  redirect(`/prihlaseni?next=${encodeURIComponent(next)}`);
}
