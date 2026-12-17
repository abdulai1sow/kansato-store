import { redirect } from "next/navigation";
import { AdminOrderManager } from "@/components/admin-order-manager";
import { getAllOrders, getCurrentSession } from "@/lib/firebase/server";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  const session = await getCurrentSession();
  if (!session.uid) redirect("/login?next=/admin/orders");
  if (!session.isAdmin) redirect("/admin");

  const orders = await getAllOrders();
  return <AdminOrderManager initialOrders={orders} />;
}
