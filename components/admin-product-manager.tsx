"use client";

import { useState, useTransition } from "react";
import { formatPrice } from "@/lib/format-price";
import { CATEGORIES, MEAT_SUBCATEGORIES } from "@/lib/categories";
import type { Product } from "@/lib/types";
import {
  createProductAction,
  updateProductAction,
  deleteProductAction,
  type AdminProductInput,
} from "@/app/admin/actions";

interface AdminProductManagerProps {
  initialProducts: Product[];
  adminEmail: string;
}

export function AdminProductManager({
  initialProducts,
  adminEmail,
}: AdminProductManagerProps) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [isPending, startTransition] = useTransition();
  const [formError, setFormError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Form states
  const [name, setName] = useState("");
  const [category, setCategory] = useState<string>("Home");
  const [customCategory, setCustomCategory] = useState("");
  const [subcategory, setSubcategory] = useState<string>("Beef");
  const [priceInDollars, setPriceInDollars] = useState("");
  const [stock, setStock] = useState("10");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [stripePriceId, setStripePriceId] = useState("");
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  function showToast(msg: string) {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  }

  function handleImageFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setFormError("Please choose an image file.");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (!result) {
        setFormError("Image preview could not be loaded.");
        return;
      }

      setImageUrl(result);
      setImagePreview(result);
      setFormError(null);
    };

    reader.readAsDataURL(file);
    event.target.value = "";
  }

  function openCreateModal() {
    setEditingProduct(null);
    setName("");
    setCategory("Home");
    setCustomCategory("");
    setSubcategory("Beef");
    setPriceInDollars("");
    setStock("10");
    setDescription("");
    setImageUrl("");
    setImagePreview(null);
    setStripePriceId("");
    setFormError(null);
    setIsCreateOpen(true);
  }

  function openEditModal(prod: Product) {
    setEditingProduct(prod);
    setName(prod.name);
    if (CATEGORIES.includes(prod.category as (typeof CATEGORIES)[number])) {
      setCategory(prod.category);
      setCustomCategory("");
    } else {
      setCategory("Custom");
      setCustomCategory(prod.category);
    }
    setPriceInDollars((prod.price / 100).toFixed(2));
    setSubcategory(prod.subcategory || "Beef");
    setStock(prod.stock.toString());
    setDescription(prod.description || "");
    setImageUrl(prod.image_url || "");
    setImagePreview(prod.image_url || null);
    setStripePriceId(prod.stripe_price_id || "");
    setFormError(null);
    setIsCreateOpen(true);
  }

  function handleSaveProduct(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const parsedPrice = parseFloat(priceInDollars);
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      setFormError("Enter a valid price greater than or equal to $0.");
      return;
    }

    const resolvedCategory =
      category === "Custom" ? customCategory.trim() || "General" : category;

    const payload: AdminProductInput = {
      name: name.trim(),
      category: resolvedCategory,
      subcategory: resolvedCategory === "Meats" ? subcategory : null,
      priceInDollars: parsedPrice,
      stock: parseInt(stock, 10) || 0,
      description: description.trim() || null,
      image_url: imageUrl.trim() || null,
      stripe_price_id: stripePriceId.trim() || null,
    };

    startTransition(async () => {
      if (editingProduct) {
        const res = await updateProductAction(editingProduct.id, payload);
        if (res.error) {
          setFormError(res.error);
        } else {
          setProducts((prev) =>
            prev.map((p) =>
              p.id === editingProduct.id
                ? {
                    ...p,
                    ...payload,
                    price: Math.round(parsedPrice * 100),
                  }
                : p,
            ),
          );
          setIsCreateOpen(false);
          showToast(`Updated "${payload.name}" successfully.`);
        }
      } else {
        const res = await createProductAction(payload);
        if (res.error) {
          setFormError(res.error);
        } else if (res.product) {
          setProducts((prev) => [res.product as Product, ...prev]);
          setIsCreateOpen(false);
          showToast(`Created "${payload.name}" successfully.`);
        }
      }
    });
  }

  function handleDelete(id: string, prodName: string) {
    if (!confirm(`Are you sure you want to delete "${prodName}"?`)) return;

    setDeletingId(id);
    startTransition(async () => {
      const res = await deleteProductAction(id);
      setDeletingId(null);
      if (res.error) {
        alert("Failed to delete product: " + res.error);
      } else {
        setProducts((prev) => prev.filter((p) => p.id !== id));
        showToast(`Deleted "${prodName}".`);
      }
    });
  }

  function handleStockAdjust(product: Product, delta: number) {
    const newStock = Math.max(0, product.stock + delta);
    setProducts((prev) =>
      prev.map((p) => (p.id === product.id ? { ...p, stock: newStock } : p)),
    );
    startTransition(async () => {
      await updateProductAction(product.id, { stock: newStock });
    });
  }

  // Filter products
  const filteredProducts = products.filter((p) => {
    const matchesSearch =
      p.name.toLowerCase().includes(search.toLowerCase()) ||
      (p.description &&
        p.description.toLowerCase().includes(search.toLowerCase())) ||
      p.category.toLowerCase().includes(search.toLowerCase());
    const matchesCategory =
      selectedCategory === "All" || p.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  // Unique categories for filters
  const allCategories = Array.from(
    new Set([...CATEGORIES, ...products.map((p) => p.category)]),
  );

  const totalStock = products.reduce((acc, p) => acc + p.stock, 0);
  const outOfStockCount = products.filter((p) => p.stock === 0).length;

  return (
    <div className="min-h-screen bg-paper font-sans text-ink">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 animate-toast-in rounded-2xl bg-forest-dark px-5 py-3 text-sm font-semibold text-paper shadow-xl">
          {toastMessage}
        </div>
      )}

      {/* Admin Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-mist/80 bg-paper/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-6">
          <div className="flex items-center gap-4">
            <a
              href="/"
              className="font-display text-2xl tracking-tight text-forest-dark transition hover:text-forest"
            >
              Kansato
            </a>
            <span className="rounded-full bg-forest/10 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-forest-dark">
              Admin Portal
            </span>
          </div>

          <div className="flex items-center gap-4">
            <span className="hidden text-xs text-ink/60 sm:inline">
              Signed in as <strong className="text-ink">{adminEmail}</strong>
            </span>
            <a
              href="/"
              className="inline-flex h-9 items-center rounded-full bg-white/80 px-4 text-xs font-semibold uppercase tracking-wider text-ink/80 ring-1 ring-ink/10 transition hover:bg-white hover:text-ink hover:ring-ink/20"
            >
              ← View Store
            </a>
            <a
              href="/admin/orders"
              className="inline-flex h-9 items-center rounded-full bg-coral px-4 text-xs font-semibold uppercase tracking-wider text-paper transition hover:bg-coral-dark"
            >
              Manage Orders
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-6 py-10">
        {/* Header & Stats */}
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-coral-dark">
              Inventory & Catalog
            </p>
            <h1 className="mt-1 font-display text-4xl tracking-tight text-forest-dark sm:text-5xl">
              Product Manager
            </h1>
            <p className="mt-2 text-sm text-ink/60">
              Create, edit, adjust stock, and manage Stripe prices for your
              store catalog.
            </p>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-coral px-6 text-sm font-semibold uppercase tracking-wider text-paper shadow-md shadow-coral/25 transition hover:bg-coral-dark active:scale-[0.98]"
          >
            + Add New Product
          </button>
        </div>

        {/* Metric Cards */}
        <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-3xl bg-white/70 p-6 ring-1 ring-ink/5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink/50">
              Total Products
            </p>
            <p className="mt-2 font-display text-3xl text-forest-dark">
              {products.length}
            </p>
          </div>

          <div className="rounded-3xl bg-white/70 p-6 ring-1 ring-ink/5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink/50">
              Total Units in Stock
            </p>
            <p className="mt-2 font-display text-3xl text-forest-dark">
              {totalStock}
            </p>
          </div>

          <div className="rounded-3xl bg-white/70 p-6 ring-1 ring-ink/5 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-ink/50">
              Out of Stock
            </p>
            <p
              className={`mt-2 font-display text-3xl ${
                outOfStockCount > 0 ? "text-coral-dark" : "text-forest"
              }`}
            >
              {outOfStockCount}
            </p>
          </div>
        </div>

        {/* Filters and Search Bar */}
        <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative max-w-md flex-1">
            <input
              type="text"
              placeholder="Search products by name, description, or category..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-11 w-full rounded-full bg-white px-5 text-sm text-ink ring-1 ring-ink/10 outline-none transition placeholder:text-ink/40 focus:ring-2 focus:ring-forest"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-3.5 top-2.5 text-xs text-ink/40 hover:text-ink"
              >
                Clear
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedCategory("All")}
              className={`h-9 rounded-full px-4 text-xs font-semibold uppercase tracking-wider transition ${
                selectedCategory === "All"
                  ? "bg-forest-dark text-paper"
                  : "bg-white/80 text-ink/65 ring-1 ring-ink/10 hover:text-ink"
              }`}
            >
              All
            </button>
            {allCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`h-9 rounded-full px-4 text-xs font-semibold uppercase tracking-wider transition ${
                  selectedCategory === cat
                    ? "bg-forest-dark text-paper"
                    : "bg-white/80 text-ink/65 ring-1 ring-ink/10 hover:text-ink"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Product Table / Cards */}
        <div className="mt-6 overflow-hidden rounded-3xl bg-white/80 shadow-sm ring-1 ring-ink/5">
          {filteredProducts.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="font-display text-xl text-ink/70">
                No products found
              </p>
              <p className="mt-1 text-sm text-ink/50">
                Try adjusting your search or add a new product.
              </p>
              <button
                type="button"
                onClick={openCreateModal}
                className="mt-4 inline-flex h-10 items-center rounded-full bg-forest px-5 text-xs font-semibold uppercase tracking-wider text-paper"
              >
                + Add Product
              </button>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-mist bg-paper/50 text-[11px] font-semibold uppercase tracking-wider text-ink/50">
                  <tr>
                    <th className="px-6 py-4">Product</th>
                    <th className="px-6 py-4">Category</th>
                    <th className="px-6 py-4">Price</th>
                    <th className="px-6 py-4">Stock</th>
                    <th className="px-6 py-4">Stripe Price ID</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-mist/60">
                  {filteredProducts.map((p) => (
                    <tr
                      key={p.id}
                      className="transition-colors hover:bg-paper/40"
                    >
                      {/* Product thumbnail & name */}
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3.5">
                          <div className="h-14 w-12 shrink-0 overflow-hidden rounded-xl bg-mist ring-1 ring-ink/5">
                            {p.image_url ? (
                              <img
                                src={p.image_url}
                                alt={p.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center font-display text-lg text-ink/20">
                                {p.name.slice(0, 1)}
                              </div>
                            )}
                          </div>
                          <div>
                            <p className="font-display text-base font-semibold leading-tight text-ink">
                              {p.name}
                            </p>
                            {p.description && (
                              <p className="mt-0.5 line-clamp-1 max-w-xs text-xs text-ink/50">
                                {p.description}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Category */}
                      <td className="px-6 py-4">
                        <span className="rounded-full bg-forest/10 px-3 py-1 text-xs font-semibold text-forest-dark">
                          {p.category}
                        </span>
                      </td>

                      {/* Price */}
                      <td className="px-6 py-4 font-semibold tabular-nums text-coral-dark">
                        {formatPrice(p.price)}
                      </td>

                      {/* Stock with quick buttons */}
                      <td className="px-6 py-4">
                        <div className="inline-flex items-center rounded-full bg-paper px-2 py-1 ring-1 ring-ink/10">
                          <button
                            type="button"
                            onClick={() => handleStockAdjust(p, -1)}
                            disabled={isPending || p.stock === 0}
                            className="h-6 w-6 rounded-full text-xs text-ink/60 transition hover:bg-white hover:text-ink disabled:opacity-30"
                            title="Decrease stock"
                          >
                            −
                          </button>
                          <span
                            className={`w-10 text-center font-semibold tabular-nums ${
                              p.stock === 0 ? "text-coral-dark" : "text-ink"
                            }`}
                          >
                            {p.stock}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleStockAdjust(p, 1)}
                            disabled={isPending}
                            className="h-6 w-6 rounded-full text-xs text-ink/60 transition hover:bg-white hover:text-ink disabled:opacity-30"
                            title="Increase stock"
                          >
                            +
                          </button>
                        </div>
                      </td>

                      {/* Stripe Price ID */}
                      <td className="px-6 py-4">
                        {p.stripe_price_id ? (
                          <span className="font-mono text-xs text-ink/70">
                            {p.stripe_price_id}
                          </span>
                        ) : (
                          <span className="rounded-full bg-coral/10 px-2.5 py-0.5 text-[10px] font-semibold text-coral-dark">
                            Missing Stripe ID
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            className="rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-ink/75 ring-1 ring-ink/10 transition hover:text-ink hover:ring-ink/30"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p.id, p.name)}
                            disabled={isPending && deletingId === p.id}
                            className="rounded-full bg-coral/10 px-3 py-1.5 text-xs font-semibold text-coral-dark transition hover:bg-coral hover:text-paper disabled:opacity-50"
                          >
                            {deletingId === p.id ? "…" : "Delete"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {/* Create / Edit Modal */}
      {isCreateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-3xl bg-paper p-8 shadow-2xl ring-1 ring-ink/10">
            <div className="flex items-center justify-between border-b border-mist pb-4">
              <div>
                <h2 className="font-display text-2xl text-forest-dark">
                  {editingProduct ? "Edit Product" : "Add New Product"}
                </h2>
                <p className="mt-0.5 text-xs text-ink/50">
                  {editingProduct
                    ? "Update pricing, inventory, or product details."
                    : "Add an item to the store catalog."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                className="rounded-full p-2 text-ink/50 transition hover:bg-mist hover:text-ink"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-6 space-y-4">
              {formError && (
                <div className="rounded-2xl bg-coral/15 p-3 text-xs font-medium text-coral-dark">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60">
                  Product Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Stoneware Carafe"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 h-11 w-full rounded-2xl bg-white px-4 text-sm text-ink ring-1 ring-ink/10 outline-none focus:ring-2 focus:ring-forest"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60">
                    Category *
                  </label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="mt-1 h-11 w-full rounded-2xl bg-white px-3.5 text-sm text-ink ring-1 ring-ink/10 outline-none focus:ring-2 focus:ring-forest"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                    <option value="Custom">+ Custom Category</option>
                  </select>
                </div>

                {category === "Custom" ? (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60">
                      Category Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Bath, Decor"
                      value={customCategory}
                      onChange={(e) => setCustomCategory(e.target.value)}
                      className="mt-1 h-11 w-full rounded-2xl bg-white px-4 text-sm text-ink ring-1 ring-ink/10 outline-none focus:ring-2 focus:ring-forest"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60">
                      Stock Count *
                    </label>
                    <input
                      type="number"
                      min={0}
                      required
                      placeholder="10"
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      className="mt-1 h-11 w-full rounded-2xl bg-white px-4 text-sm text-ink ring-1 ring-ink/10 outline-none focus:ring-2 focus:ring-forest"
                    />
                  </div>
                )}
              </div>

              {category === "Meats" && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60">
                    Meat Subcategory *
                  </label>
                  <select
                    required
                    value={subcategory}
                    onChange={(e) => setSubcategory(e.target.value)}
                    className="mt-1 h-11 w-full rounded-2xl bg-white px-3.5 text-sm text-ink ring-1 ring-ink/10 outline-none focus:ring-2 focus:ring-forest"
                  >
                    {MEAT_SUBCATEGORIES.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {category === "Custom" && (
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60">
                    Stock Count *
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    placeholder="10"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="mt-1 h-11 w-full rounded-2xl bg-white px-4 text-sm text-ink ring-1 ring-ink/10 outline-none focus:ring-2 focus:ring-forest"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60">
                    Price (USD $) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    required
                    placeholder="34.00"
                    value={priceInDollars}
                    onChange={(e) => setPriceInDollars(e.target.value)}
                    className="mt-1 h-11 w-full rounded-2xl bg-white px-4 text-sm text-ink ring-1 ring-ink/10 outline-none focus:ring-2 focus:ring-forest"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60">
                    Stripe Price ID (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="price_... (or leave blank to auto-create)"
                    value={stripePriceId}
                    onChange={(e) => setStripePriceId(e.target.value)}
                    className="mt-1 h-11 w-full rounded-2xl bg-white px-4 text-sm font-mono text-ink ring-1 ring-ink/10 outline-none focus:ring-2 focus:ring-forest"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60">
                  Image
                </label>

                <div className="mt-2 space-y-3">
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-dashed border-ink/15 bg-white px-4 py-3 text-sm text-ink/65 transition hover:border-forest hover:text-ink">
                    <span className="font-medium">
                      Choose image from computer
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageFileChange}
                      className="hidden"
                    />
                  </label>

                  <input
                    type="url"
                    placeholder="Or paste an image URL here"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    className="h-11 w-full rounded-2xl bg-white px-4 text-sm text-ink ring-1 ring-ink/10 outline-none focus:ring-2 focus:ring-forest"
                  />
                </div>

                {imagePreview && (
                  <div className="mt-2 flex items-center gap-3">
                    <img
                      src={imagePreview}
                      alt="Preview"
                      className="h-16 w-16 rounded-xl object-cover ring-1 ring-ink/10"
                      onError={(e) => (e.currentTarget.style.display = "none")}
                    />
                    <span className="text-xs text-ink/50">Preview</span>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-ink/60">
                  Description
                </label>
                <textarea
                  rows={3}
                  placeholder="Brief product description for customers..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="mt-1 w-full rounded-2xl bg-white p-3.5 text-sm text-ink ring-1 ring-ink/10 outline-none focus:ring-2 focus:ring-forest"
                />
              </div>

              <div className="mt-6 flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(false)}
                  className="h-11 rounded-full px-5 text-xs font-semibold uppercase tracking-wider text-ink/70 hover:text-ink"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="inline-flex h-11 items-center justify-center rounded-full bg-forest px-6 text-xs font-semibold uppercase tracking-wider text-paper shadow-md transition hover:bg-forest-dark active:scale-[0.98] disabled:opacity-50"
                >
                  {isPending
                    ? "Saving…"
                    : editingProduct
                      ? "Update Product"
                      : "Create Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
