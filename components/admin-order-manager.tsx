"use client";

import { useState, useTransition } from "react";
import { updateOrderStatusAction } from "@/app/admin/actions";
import { formatPrice } from "@/lib/format-price";
import type { CustomerOrder, OrderStatus } from "@/lib/orders";

const LABELS: Record<OrderStatus, string> = {
  preparing: "Preparing",
  ready: "Ready for pickup",
  picked_up: "Picked up",
};

export function AdminOrderManager({
  initialOrders,
}: {
  initialOrders: CustomerOrder[];
}) {
  const [orders, setOrders] = useState(initialOrders);
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  function updateStatus(id: string, status: OrderStatus) {
    setMessage(null);
    startTransition(async () => {
      const result = await updateOrderStatusAction(id, status);
      if (result.error) {
        setMessage(result.error);
        return;
      }
      setOrders((current) =>
        current.map((order) =>
          order.id === id ? { ...order, status } : order,
        ),
      );
      setMessage(`Order updated to ${LABELS[status].toLowerCase()}.`);
    });
  }

  return (
    <div className="min-h-screen bg-paper px-5 py-10 text-ink">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-coral-dark">
              Pickup fulfillment
            </p>
            <h1 className="mt-2 font-display text-4xl tracking-tight text-forest-dark">
              Order Manager
            </h1>
            <p className="mt-2 text-sm text-ink/60">
              Update an order and the customer tracker changes immediately.
            </p>
          </div>
          <div className="flex gap-2">
            <a
              href="/admin"
              className="inline-flex h-11 items-center rounded-full bg-white px-5 text-xs font-semibold uppercase tracking-wider ring-1 ring-ink/10"
            >
              Product manager
            </a>
            <a
              href="/"
              className="inline-flex h-11 items-center rounded-full bg-forest px-5 text-xs font-semibold uppercase tracking-wider text-paper"
            >
              View store
            </a>
          </div>
        </div>

        {message && (
          <p className="mt-6 rounded-2xl bg-forest/10 px-4 py-3 text-sm text-forest-dark">
            {message}
          </p>
        )}

        <div className="mt-8 space-y-5">
          {orders.length === 0 ? (
            <div className="rounded-3xl bg-white/80 p-12 text-center ring-1 ring-ink/5">
              <p className="font-display text-2xl text-forest-dark">
                No paid orders yet
              </p>
              <p className="mt-2 text-sm text-ink/50">
                New Stripe orders will appear here.
              </p>
            </div>
          ) : (
            orders.map((order) => (
              <article
                key={order.id}
                className="rounded-3xl bg-white/80 p-6 shadow-sm ring-1 ring-ink/5"
              >
                <div className="flex flex-col justify-between gap-5 lg:flex-row">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink/40">
                      Order #{order.id.slice(-8).toUpperCase()}
                    </p>
                    <h2 className="mt-2 font-display text-xl text-ink">
                      {order.email || "Customer"}
                    </h2>
                    <p className="mt-1 text-xs text-ink/45">
                      {order.createdAt
                        ? new Date(order.createdAt).toLocaleString()
                        : "Date unavailable"}
                    </p>
                    <p className="mt-3 font-display text-2xl text-coral-dark">
                      {formatPrice(order.total)}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {(Object.keys(LABELS) as OrderStatus[]).map((status) => (
                      <button
                        key={status}
                        type="button"
                        disabled={isPending || order.status === status}
                        onClick={() => updateStatus(order.id, status)}
                        className={`h-10 rounded-full px-4 text-[10px] font-semibold uppercase tracking-wider transition disabled:cursor-not-allowed ${
                          order.status === status
                            ? "bg-forest text-paper"
                            : "bg-paper text-ink/65 ring-1 ring-ink/10 hover:text-ink"
                        }`}
                      >
                        {LABELS[status]}
                      </button>
                    ))}
                  </div>
                </div>

                <ul className="mt-5 grid gap-2 border-t border-mist pt-4 sm:grid-cols-2">
                  {order.items.map((item) => (
                    <li
                      key={`${order.id}-${item.productId}`}
                      className="rounded-xl bg-paper/70 px-3 py-2 text-sm text-ink/65"
                    >
                      {item.quantity} × {item.name}
                    </li>
                  ))}
                </ul>
              </article>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
