"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Boxes,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";

import api from "@/lib/axios";

import {
  PRODUCT_UNITS,
  emptyPagination,
  errorMessage,
  formatCurrency,
  formatDate,
  formatNumber,
  statusClass,
} from "@/lib/inventory";
import type { CategoryRow, Pagination, ProductRow } from "@/lib/inventory";

import {
  Badge,
  ConfirmDialog,
  EmptyRow,
  Field,
  Modal,
  PageHeader,
  PaginationBar,
  SearchBox,
  SelectInput,
  Spinner,
  StatCard,
  TextArea,
  TextInput,
  ToastStack,
  controlClass,
  tableCellClass,
  tableHeadClass,
  useToasts,
} from "@/components/inventory/ui";

type FormState = {
  name: string;
  sku: string;
  categoryId: string;
  description: string;
  unit: string;
  purchaseRate: string;
  salesRate: string;
  openingStock: string;
  minimumStock: string;
  gstPercentage: string;
  image: string;
  status: string;
};

const emptyForm: FormState = {
  name: "",
  sku: "",
  categoryId: "",
  description: "",
  unit: "Nos",
  purchaseRate: "0",
  salesRate: "0",
  openingStock: "0",
  minimumStock: "0",
  gstPercentage: "0",
  image: "",
  status: "Active",
};

const toForm = (product: ProductRow): FormState => ({
  name: product.name || "",
  sku: product.sku || "",
  categoryId: product.categoryId || "",
  description: product.description || "",
  unit: product.unit || "Nos",
  purchaseRate: String(product.purchaseRate ?? 0),
  salesRate: String(product.salesRate ?? 0),
  openingStock: String(product.openingStock ?? 0),
  minimumStock: String(product.minimumStock ?? 0),
  gstPercentage: String(product.gstPercentage ?? 0),
  image: product.image || "",
  status: product.status || "Active",
});

export default function ProductsPage() {
  const { toasts, push, dismiss } = useToasts();

  const [products, setProducts] = useState<ProductRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [pagination, setPagination] = useState<Pagination>(emptyPagination);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ProductRow | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [viewing, setViewing] = useState<ProductRow | null>(null);
  const [deleting, setDeleting] = useState<ProductRow | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const reply = await api.get("/products", {
        params: {
          search,
          categoryId: categoryFilter,
          status: statusFilter,
          lowStock: lowStockOnly ? "true" : "",
          page,
          limit: 10,
        },
      });

      setProducts(reply.data?.products || []);
      setPagination(reply.data?.pagination || emptyPagination);
    } catch (requestError) {
      setError(errorMessage(requestError, "Unable to load products."));
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter, statusFilter, lowStockOnly, page]);

  useEffect(() => {
    const timer = setTimeout(loadProducts, 300);

    return () => clearTimeout(timer);
  }, [loadProducts]);

  useEffect(() => {
    api
      .get("/categories", { params: { limit: 200 } })
      .then((reply) => setCategories(reply.data?.categories || []))
      .catch(() => setCategories([]));
  }, []);

  const lowStock = useMemo(
    () => products.filter((product) => product.isLowStock),
    [products]
  );

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError("");
    setFormOpen(true);
  };

  const openEdit = (product: ProductRow) => {
    setEditing(product);
    setForm(toForm(product));
    setFormError("");
    setFormOpen(true);
  };

  const update = (key: keyof FormState, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));

  const save = async () => {
    setFormError("");

    if (!form.name.trim()) {
      setFormError("Product name is required.");
      return;
    }

    if (!form.sku.trim()) {
      setFormError("Product code is required.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        ...form,
        categoryId: form.categoryId || null,
        purchaseRate: Number(form.purchaseRate) || 0,
        salesRate: Number(form.salesRate) || 0,
        openingStock: Number(form.openingStock) || 0,
        minimumStock: Number(form.minimumStock) || 0,
        gstPercentage: Number(form.gstPercentage) || 0,
      };

      const reply = editing
        ? await api.put(`/products/${editing._id}`, payload)
        : await api.post("/products", payload);

      push("success", reply.data?.message || "Product saved successfully");
      setFormOpen(false);
      loadProducts();
    } catch (requestError) {
      setFormError(errorMessage(requestError, "Unable to save the product."));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;

    setDeleteLoading(true);

    try {
      const reply = await api.delete(`/products/${deleting._id}`);

      push("success", reply.data?.message || "Product deleted");
      setDeleting(null);
      loadProducts();
    } catch (requestError) {
      push("error", errorMessage(requestError, "Unable to delete the product."));
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-5 pb-6 text-gray-700">
      <ToastStack toasts={toasts} onClose={dismiss} />

      <PageHeader
        title="Our Products"
        subtitle="Add products, set rates and keep stock details in one place."
      >
        <button
          type="button"
          onClick={loadProducts}
          className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs font-semibold text-gray-600 hover:bg-gray-50"
        >
          <RefreshCw size={14} />
          Refresh
        </button>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700"
        >
          <Plus size={15} />
          Add product
        </button>
      </PageHeader>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Products in this list"
          value={formatNumber(pagination.totalRecords)}
          icon={Boxes}
          tone="blue"
        />

        <StatCard
          label="Low stock on this page"
          value={formatNumber(lowStock.length)}
          icon={AlertTriangle}
          tone="rose"
        />

        <StatCard
          label="Categories"
          value={formatNumber(categories.length)}
          icon={Boxes}
          tone="violet"
        />
      </div>

      {error && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      )}

      <div className="rounded-xl border border-gray-100 bg-white">
        <div className="flex flex-col gap-2 border-b border-gray-100 p-4 sm:flex-row sm:items-center">
          <SearchBox
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search by name or product code"
            className="sm:max-w-xs"
          />

          <SelectInput
            value={categoryFilter}
            onChange={(event) => {
              setCategoryFilter(event.target.value);
              setPage(1);
            }}
            className="sm:w-44"
          >
            <option value="">All categories</option>

            {categories.map((category) => (
              <option key={category._id} value={category._id}>
                {category.name}
              </option>
            ))}
          </SelectInput>

          <SelectInput
            value={statusFilter}
            onChange={(event) => {
              setStatusFilter(event.target.value);
              setPage(1);
            }}
            className="sm:w-36"
          >
            <option value="">All status</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </SelectInput>

          <label className="inline-flex items-center gap-2 rounded-lg border border-gray-200 px-3 py-2.5 text-xs font-medium text-gray-600">
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(event) => {
                setLowStockOnly(event.target.checked);
                setPage(1);
              }}
              className="h-3.5 w-3.5 accent-teal-600"
            />
            Low stock only
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1060px] text-sm">
            <thead className={tableHeadClass}>
              <tr>
                <th className="px-4 py-3">Product</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Unit</th>
                <th className="px-4 py-3 text-right">Purchase rate</th>
                <th className="px-4 py-3 text-right">Sales rate</th>
                <th className="px-4 py-3 text-right">Stock</th>
                <th className="px-4 py-3 text-right">GST</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading || products.length === 0 ? (
                <EmptyRow
                  colSpan={9}
                  loading={loading}
                  message="No products yet. Add your first product."
                />
              ) : (
                products.map((product) => (
                  <tr
                    key={product._id}
                    className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50"
                  >
                    <td className={tableCellClass}>
                      <div className="flex items-center gap-3">
                        {product.image ? (
                          <img
                            src={product.image}
                            alt={product.name}
                            className="h-9 w-9 rounded-lg border border-gray-100 object-cover"
                          />
                        ) : (
                          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-[11px] font-bold text-teal-600">
                            {product.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}

                        <div className="min-w-0">
                          <p className="truncate font-semibold text-gray-800">
                            {product.name}
                          </p>

                          <p className="text-[11px] text-gray-400">
                            {product.sku}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className={`${tableCellClass} text-gray-600`}>
                      {product.categoryName || "—"}
                    </td>

                    <td className={`${tableCellClass} text-gray-600`}>
                      {product.unit}
                    </td>

                    <td className={`${tableCellClass} text-right`}>
                      {formatCurrency(product.purchaseRate)}
                    </td>

                    <td className={`${tableCellClass} text-right`}>
                      {formatCurrency(product.salesRate)}
                    </td>

                    <td className={`${tableCellClass} text-right`}>
                      <div className="inline-flex flex-col items-end">
                        <span
                          className={`font-semibold ${
                            product.isLowStock ? "text-rose-600" : "text-gray-800"
                          }`}
                        >
                          {formatNumber(product.availableStock)} {product.unit}
                        </span>

                        {product.isLowStock ? (
                          <span className="text-[10px] font-semibold text-rose-500">
                            Low stock
                          </span>
                        ) : (
                          <span className="text-[10px] text-gray-400">
                            Min {formatNumber(product.minimumStock)}
                          </span>
                        )}
                      </div>
                    </td>

                    <td className={`${tableCellClass} text-right text-gray-600`}>
                      {formatNumber(product.gstPercentage)}%
                    </td>

                    <td className={tableCellClass}>
                      <Badge className={statusClass(product.status)}>
                        {product.status}
                      </Badge>
                    </td>

                    <td className={`${tableCellClass} text-right`}>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewing(product)}
                          className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
                          title="View"
                        >
                          <Eye size={15} />
                        </button>

                        <button
                          type="button"
                          onClick={() => openEdit(product)}
                          className="rounded-lg p-1.5 text-teal-600 hover:bg-teal-50"
                          title="Edit"
                        >
                          <Pencil size={15} />
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleting(product)}
                          className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                          title="Delete"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar pagination={pagination} onPage={setPage} />
      </div>

      {/* FORM */}
      <Modal
        open={formOpen}
        wide
        title={editing ? "Edit product" : "Add product"}
        subtitle="Available stock changes with purchases, sales and adjustments."
        onClose={() => setFormOpen(false)}
        footer={
          <>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50"
            >
              Cancel
            </button>

            <button
              type="button"
              onClick={save}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {saving && <Spinner size={14} />}
              {editing ? "Save changes" : "Create product"}
            </button>
          </>
        }
      >
        {formError && (
          <p className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {formError}
          </p>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Product name" required className="sm:col-span-2">
            <TextInput
              value={form.name}
              onChange={(event) => update("name", event.target.value)}
              placeholder="e.g. A4 Paper Ream"
            />
          </Field>

          <Field label="Product code / SKU" required>
            <TextInput
              value={form.sku}
              onChange={(event) => update("sku", event.target.value.toUpperCase())}
              placeholder="e.g. PAPER-A4"
            />
          </Field>

          <Field label="Category">
            <SelectInput
              value={form.categoryId}
              onChange={(event) => update("categoryId", event.target.value)}
            >
              <option value="">No category</option>

              {categories.map((category) => (
                <option key={category._id} value={category._id}>
                  {category.name}
                </option>
              ))}
            </SelectInput>
          </Field>

          <Field label="Unit">
            <SelectInput
              value={form.unit}
              onChange={(event) => update("unit", event.target.value)}
            >
              {PRODUCT_UNITS.map((unit) => (
                <option key={unit}>{unit}</option>
              ))}
            </SelectInput>
          </Field>

          <Field label="Status">
            <SelectInput
              value={form.status}
              onChange={(event) => update("status", event.target.value)}
            >
              <option>Active</option>
              <option>Inactive</option>
            </SelectInput>
          </Field>

          <Field label="Purchase rate">
            <TextInput
              type="number"
              min="0"
              step="any"
              value={form.purchaseRate}
              onChange={(event) => update("purchaseRate", event.target.value)}
            />
          </Field>

          <Field label="Sales rate">
            <TextInput
              type="number"
              min="0"
              step="any"
              value={form.salesRate}
              onChange={(event) => update("salesRate", event.target.value)}
            />
          </Field>

          <Field label="GST %">
            <TextInput
              type="number"
              min="0"
              max="100"
              step="any"
              value={form.gstPercentage}
              onChange={(event) => update("gstPercentage", event.target.value)}
            />
          </Field>

          <Field
            label="Opening stock"
            hint={
              editing
                ? "A change here moves the available stock by the same amount."
                : "This becomes the first stock of the product."
            }
          >
            <TextInput
              type="number"
              min="0"
              step="any"
              value={form.openingStock}
              onChange={(event) => update("openingStock", event.target.value)}
            />
          </Field>

          <Field label="Minimum stock alert">
            <TextInput
              type="number"
              min="0"
              step="any"
              value={form.minimumStock}
              onChange={(event) => update("minimumStock", event.target.value)}
            />
          </Field>

          <Field label="Product image link" hint="Paste an https image link.">
            <TextInput
              value={form.image}
              onChange={(event) => update("image", event.target.value)}
              placeholder="https://..."
            />
          </Field>

          <Field label="Description" className="sm:col-span-3">
            <TextArea
              value={form.description}
              onChange={(event) => update("description", event.target.value)}
              placeholder="Short product note"
            />
          </Field>

          {form.image && (
            <div className="sm:col-span-3">
              <img
                src={form.image}
                alt="Product preview"
                className="h-24 w-24 rounded-lg border border-gray-100 object-cover"
              />
            </div>
          )}
        </div>
      </Modal>

      {/* VIEW */}
      <Modal
        open={Boolean(viewing)}
        title={viewing?.name || "Product"}
        subtitle={viewing ? `Code: ${viewing.sku}` : ""}
        onClose={() => setViewing(null)}
      >
        {viewing && (
          <div className="space-y-4">
            {viewing.image && (
              <img
                src={viewing.image}
                alt={viewing.name}
                className="h-32 w-32 rounded-xl border border-gray-100 object-cover"
              />
            )}

            <div className="grid grid-cols-2 gap-3 text-sm">
              {[
                ["Category", viewing.categoryName || "—"],
                ["Unit", viewing.unit],
                ["Purchase rate", formatCurrency(viewing.purchaseRate)],
                ["Sales rate", formatCurrency(viewing.salesRate)],
                ["Opening stock", formatNumber(viewing.openingStock)],
                ["Available stock", `${formatNumber(viewing.availableStock)} ${viewing.unit}`],
                ["Minimum stock", formatNumber(viewing.minimumStock)],
                ["GST", `${formatNumber(viewing.gstPercentage)}%`],
                ["Status", viewing.status],
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg bg-gray-50 px-3 py-2">
                  <p className="text-[10px] font-semibold uppercase tracking-wide text-gray-400">
                    {label}
                  </p>

                  <p className="mt-0.5 text-sm font-medium text-gray-800">
                    {value}
                  </p>
                </div>
              ))}
            </div>

            {viewing.description && (
              <p className="rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-600">
                {viewing.description}
              </p>
            )}

            {viewing.isLowStock && (
              <p className="flex items-center gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                <AlertTriangle size={14} />
                Stock is at or below the minimum alert level.
              </p>
            )}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        message={
          deleting
            ? `Delete ${deleting.name}? A product with transaction history becomes Inactive instead.`
            : ""
        }
        loading={deleteLoading}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
