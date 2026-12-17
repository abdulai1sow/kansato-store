export type Product = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  stripe_price_id: string | null;
  stock: number;
  category: string;
  subcategory?: string | null;
};
