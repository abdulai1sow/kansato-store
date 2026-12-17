"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { formatPrice } from "@/lib/format-price";
import type { CustomerOrder, OrderStatus } from "@/lib/orders";

const STEPS: Array<{ status: OrderStatus; label: string; detail: string }> = [
  {
    status: "preparing",
    label: "Order received",
    detail: "We are preparing your items.",
  },
  {
    status: "ready",
    label: "Ready for pickup",
    detail: "Your order is waiting at the store.",
  },
  {
    status: "picked_up",
    label: "Picked up",
    detail: "Thank you for shopping with us.",
  },
];

const STATUS_INDEX: Record<OrderStatus, number> = {
  preparing: 0,
  ready: 1,
  picked_up: 2,
};

function formatDate(value: string) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
}

export function OrderAutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const timer = window.setInterval(() => router.refresh(), 15_000);
    return () => window.clearInterval(timer);
  }, [router]);
  return null;
}

export function OrderTracker({ order }: { order: CustomerOrder }) {
  const currentIndex = STATUS_INDEX[order.status];

  return (
    <article className="overflow-hidden rounded-3xl bg-white/80 shadow-sm ring-1 ring-ink/5">
      <header className="flex flex-col justify-between gap-3 border-b border-mist bg-forest px-6 py-5 text-paper sm:flex-row sm:items-center">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-paper/55">
            Order #{order.id.slice(-8).toUpperCase()}
          </p>
          <p className="mt-1 text-sm text-paper/75">
            {formatDate(order.createdAt)}
          </p>
        </div>
        <p className="font-display text-2xl tabular-nums">
          {formatPrice(order.total)}
        </p>
      </header>

      <div className="p-6">
        <ol className="grid grid-cols-3 gap-2">
          {STEPS.map((step, index) => {
            const complete = index <= currentIndex;
            const active = index === currentIndex;
            return (
              <li key={step.status} className="relative text-center">
                <div
                  className={`mx-auto flex h-9 w-9 items-center justify-center rounded-full text-sm font-bold ring-4 ring-white ${
                    complete ? "bg-forest text-paper" : "bg-mist text-ink/30"
                  }`}
                >
                  {complete ? "✓" : index + 1}
                </div>
                <p
                  className={`mt-3 text-xs font-semibold ${active ? "text-forest-dark" : "text-ink/45"}`}
                >
                  {step.label}
                </p>
              </li>
            );
          })}
        </ol>

        <div className="mt-6 rounded-2xl bg-forest/5 px-4 py-3 text-center">
          <p className="font-display text-xl text-forest-dark">
            {STEPS[currentIndex].detail}
          </p>
          {order.status === "ready" && (
            <p className="mt-1 text-xs text-ink/55">
              Pickup: 5157 Old National Hwy, College Park, GA 30349
            </p>
          )}
        </div>

        <div className="mt-6">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-ink/45">
            Order items
          </p>
          <ul className="mt-3 divide-y divide-mist">
            {order.items.map((item) => (
              <li
                key={`${order.id}-${item.productId}`}
                className="flex items-center justify-between gap-4 py-3 text-sm"
              >
                <span className="text-ink/70">
                  {item.quantity} × {item.name}
                </span>
                <span className="font-semibold tabular-nums text-ink">
                  {formatPrice(item.unitPrice * item.quantity)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <Link
          href="/account/orders"
          className="mt-5 inline-flex h-10 items-center rounded-full px-4 text-[10px] font-semibold uppercase tracking-wider text-ink/45 ring-1 ring-ink/10 transition hover:text-ink"
        >
          Refresh status
        </Link>
      </div>
    </article>
  );
}
