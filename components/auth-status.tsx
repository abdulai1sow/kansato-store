"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export function AuthStatus({ email }: { email: string | null }) {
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
    const supabase = createClient();
    await supabase.auth.signOut();
    setPending(false);
    router.push("/");
    router.refresh();
  }

  return (
    <div className="flex items-center gap-3">
      <span className="hidden max-w-[10rem] truncate text-[11px] font-semibold uppercase tracking-[0.14em] text-ink/50 sm:inline">
        {email}
      </span>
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
