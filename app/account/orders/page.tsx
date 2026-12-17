import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentSession, getOrdersForUser } from "@/lib/firebase/server";
import { OrderAutoRefresh, OrderTracker } from "@/components/order-tracker";

export const dynamic = "force-dynamic";

export default async function OrdersPage() {
  const session = await getCurrentSession();
  if (!session.uid) redirect("/login?next=/account/orders");

  const orders = await getOrdersForUser(session.uid);

  return (
    <main className="min-h-screen bg-paper px-5 py-10 text-ink">
      <OrderAutoRefresh />
      <div className="mx-auto max-w-4xl">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-forest">
              Your account
            </p>
            <h1 className="mt-2 font-display text-4xl tracking-tight text-forest-dark sm:text-5xl">
              Track your orders
            </h1>
            <p className="mt-2 text-sm text-ink/60">
              See when your store pickup order is preparing or ready.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex h-11 items-center justify-center rounded-full bg-white px-5 text-xs font-semibold uppercase tracking-wider text-ink/70 ring-1 ring-ink/10 transition hover:text-ink"
          >
            ← Continue shopping
          </Link>
        </div>

        {orders.length === 0 ? (
          <section className="mt-10 rounded-3xl bg-white/75 p-10 text-center ring-1 ring-ink/5">
            <h2 className="font-display text-2xl text-forest-dark">
              No orders yet
            </h2>
            <p className="mt-2 text-sm text-ink/55">
              Your paid pickup orders will appear here.
            </p>
          </section>
        ) : (
          <div className="mt-10 space-y-6">
            {orders.map((order) => (
              <OrderTracker key={order.id} order={order} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
