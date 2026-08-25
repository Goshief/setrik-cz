import { redirect } from "next/navigation";

type PageProps = {
  params: Promise<{ slug: string }>;
};

export default async function ProduktAliasPage({ params }: PageProps) {
  const { slug } = await params;
  redirect(`/nabidky/${encodeURIComponent(slug)}`);
}
