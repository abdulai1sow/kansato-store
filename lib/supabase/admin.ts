/**
 * Service-role client. Bypasses RLS. Server-only — never import this from
 * a Client Component or prefix the key with NEXT_PUBLIC_.
 */
export function createServiceRoleClient() {
  throw new Error(
    "This app has been migrated to Firebase. Remove any remaining Supabase admin imports.",
  );
}
