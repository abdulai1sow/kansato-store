-- Adds an admin flag to profiles and lets admins manage the product catalog.
-- Safe to run multiple times. Run in the Supabase SQL Editor.
UPDATE public.profiles
SET is_admin = true
WHERE email = 'doloa789@gmail.com';

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_admin boolean NOT NULL DEFAULT false;

-- Admins can insert, update, and delete products. Everyone can still read them
-- via the existing "Anyone can read products" policy.
DROP POLICY IF EXISTS "Admins can insert products" ON public.products;
CREATE POLICY "Admins can insert products"
  ON public.products
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.is_admin
    )
  );

DROP POLICY IF EXISTS "Admins can update products" ON public.products;
CREATE POLICY "Admins can update products"
  ON public.products
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.is_admin
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.is_admin
    )
  );

DROP POLICY IF EXISTS "Admins can delete products" ON public.products;
CREATE POLICY "Admins can delete products"
  ON public.products
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.profiles
      WHERE profiles.id = auth.uid() AND profiles.is_admin
    )
  );

GRANT INSERT, UPDATE, DELETE ON TABLE public.products TO authenticated;

-- Make the first admin. Replace with your own email, then run this once:
-- UPDATE public.profiles SET is_admin = true WHERE email = 'you@example.com';

NOTIFY pgrst, 'reload schema';
