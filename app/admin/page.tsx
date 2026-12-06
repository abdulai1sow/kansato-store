import { redirect } from "next/navigation";
import { AdminProductManager } from "@/components/admin-product-manager";
import { getCurrentSession, getProductsFromStore } from "@/lib/firebase/server";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getCurrentSession();

  if (!session.uid) {
    redirect("/login?next=/admin");
  }

  if (!session.isAdmin) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-paper px-6 py-20 text-ink">
        <div className="w-full max-w-lg rounded-3xl bg-white/80 p-8 shadow-xl ring-1 ring-ink/5">
          <span className="rounded-full bg-coral/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-coral-dark">
            Restricted Area
          </span>
          <h1 className="mt-3 font-display text-3xl tracking-tight text-forest-dark">
            Admin Access Required
          </h1>
          <p className="mt-2 text-sm leading-6 text-ink/70">
            You are signed in as{" "}
            <strong className="text-ink">{session.email}</strong>, but this
            account does not currently have administrator privileges.
          </p>

          <div className="mt-6 rounded-2xl bg-paper p-4 ring-1 ring-ink/10">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink/60">
              How to grant admin access
            </p>
            <p className="mt-1 text-xs text-ink/60">
              In Firebase, set the user document for this account in{" "}
              <code className="rounded bg-mist px-1 py-0.5">
                users/{session.uid}
              </code>{" "}
              to:
            </p>
            <pre className="mt-2 overflow-x-auto rounded-xl bg-ink p-3 font-mono text-xs text-paper">
              {`{
  "isAdmin": true
}`}
            </pre>
          </div>

          <div className="mt-6 flex items-center justify-between gap-4">
            <a
              href="/"
              className="inline-flex h-11 items-center justify-center rounded-full bg-white px-5 text-xs font-semibold uppercase tracking-wider text-ink ring-1 ring-ink/10 transition hover:bg-mist"
            >
              ← Back to Store
            </a>
            <a
              href="/admin"
              className="inline-flex h-11 items-center justify-center rounded-full bg-forest px-5 text-xs font-semibold uppercase tracking-wider text-paper transition hover:bg-forest-dark"
            >
              Refresh Status
            </a>
          </div>
        </div>
      </main>
    );
  }

  const products = await getProductsFromStore();

  return (
    <AdminProductManager
      initialProducts={products}
      adminEmail={session.email ?? "admin"}
    />
  );
}
