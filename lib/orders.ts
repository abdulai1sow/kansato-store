export const ORDER_STATUSES = ["preparing", "ready", "picked_up"] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type OrderItem = {
  productId: string;
  name: string;
  quantity: number;
  unitPrice: number;
};

export type CustomerOrder = {
  id: string;
  userId: string;
  email: string;
  items: OrderItem[];
  total: number;
  status: OrderStatus;
  createdAt: string;
  readyAt: string | null;
  pickedUpAt: string | null;
};
