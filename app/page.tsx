import { withCategory } from "@/lib/categories";
import { Storefront } from "@/components/storefront";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let firstName: string | null = null;
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("full_name")
      .eq("id", user.id)
      .maybeSingle();

    firstName = profile?.full_name?.trim().split(/\s+/)[0] ?? null;
  }

  const { data, error } = await supabase
    .from("products")
    .select("id, name, description, price, image_url, stripe_price_id, stock")
    .order("name");

  if (error) {
    console.error("Failed to load products", error.message);
    return (
      <main className="mx-auto max-w-6xl px-5 py-24">
        <p className="text-sm text-ink/60">
          Products are unavailable right now.
        </p>
      </main>
    );
  }

  return (
    <Storefront
      products={(data ?? []).map(withCategory)}
      userEmail={user?.email ?? null}
      firstName={firstName}
    />
  );
}
