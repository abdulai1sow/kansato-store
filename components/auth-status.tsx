"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { signOutUser } from "@/lib/firebase/client";

export function AuthStatus({
  email,
  isAdmin,
}: {
  email: string | null;
  isAdmin?: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  if (!email) {
    return (
      <a
        href="/login"
        className="inline-flex h-10 items-center rounded-full bg-white/70 px-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink/70 ring-1 ring-ink/10 transition hover:text-ink hover:ring-ink/20"
      >
        Sign in
      </a>
    );
  }

  async function onSignOut() {
    setPending(true);
    try {
      await signOutUser();
    } finally {
      setPending(false);
      router.push("/");
      router.refresh();
    }
  }

  return (
    <div className="flex items-center gap-3">
      {isAdmin && (
        <a
          href="/admin"
          className="inline-flex h-9 items-center rounded-full bg-forest/15 px-3.5 text-[11px] font-semibold uppercase tracking-wider text-forest-dark transition hover:bg-forest hover:text-paper"
        >
          ⚙ Admin
        </a>
      )}
      <span className="hidden max-w-[10rem] truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/50 sm:inline">
        {email}
      </span>
      <a
        href="/account/orders"
        className="h-10 rounded-full bg-white/70 px-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink/70 ring-1 ring-ink/10 transition hover:text-ink hover:ring-ink/20"
        style={{ display: "inline-flex", alignItems: "center" }}
      >
        Orders
      </a>
      <button
        type="button"
        onClick={onSignOut}
        disabled={pending}
        className="h-10 rounded-full bg-white/70 px-4 text-[11px] font-semibold uppercase tracking-[0.16em] text-ink/70 ring-1 ring-ink/10 transition hover:text-ink hover:ring-ink/20 disabled:opacity-50"
      >
        {pending ? "…" : "Sign out"}
      </button>
    </div>
  );
}
