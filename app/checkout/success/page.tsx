import Link from "next/link";

export default async function CheckoutSuccessPage({
  searchParams,
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const params = await searchParams;
  const hasSession = Boolean(params.session_id);

  return (
    <main className="flex min-h-screen items-center justify-center bg-paper px-5 py-16 text-ink">
      <section className="w-full max-w-lg rounded-3xl bg-white/80 p-8 text-center shadow-xl ring-1 ring-ink/5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-forest">
          {hasSession ? "Payment received" : "Checkout complete"}
        </p>
        <h1 className="mt-3 font-display text-4xl tracking-tight text-forest-dark">
          Thank you for your order
        </h1>
        <p className="mt-4 text-sm leading-6 text-ink/65">
          Your order is scheduled for pickup at 5157 Old National Hwy, College
          Park, GA 30349.
        </p>
        <Link
          href="/account/orders"
          className="mt-7 inline-flex h-11 items-center justify-center rounded-full bg-forest px-6 text-xs font-semibold uppercase tracking-wider text-paper transition hover:bg-forest-dark"
        >
          Track my order
        </Link>
        <Link
          href="/"
          className="ml-2 mt-3 inline-flex h-11 items-center justify-center rounded-full bg-white px-6 text-xs font-semibold uppercase tracking-wider text-ink/70 ring-1 ring-ink/10 transition hover:text-ink sm:mt-7"
        >
          Back to the store
        </Link>
      </section>
    </main>
  );
}
