"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, RefreshCw, Tags, Trash2 } from "lucide-react";

import api from "@/lib/axios";

import { errorMessage, statusClass } from "@/lib/inventory";
import type { CategoryRow } from "@/lib/inventory";

import {
  Badge,
  ConfirmDialog,
  EmptyRow,
  Field,
  Modal,
  PageHeader,
  SearchBox,
  SelectInput,
  Spinner,
  TextArea,
  TextInput,
  ToastStack,
  tableCellClass,
  tableHeadClass,
  useToasts,
} from "@/components/inventory/ui";

const emptyForm = { name: "", description: "", status: "Active" };

export default function CategoriesPage() {
  const { toasts, push, dismiss } = useToasts();

  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [deleting, setDeleting] = useState<CategoryRow | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const reply = await api.get("/categories", {
        params: { search, status: statusFilter, limit: 200 },
      });

      setCategories(reply.data?.categories || []);
    } catch (requestError) {
      setError(errorMessage(requestError, "Unable to load categories."));
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(loadCategories, 300);

    return () => clearTimeout(timer);
  }, [loadCategories]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError("");
    setFormOpen(true);
  };

  const openEdit = (category: CategoryRow) => {
    setEditing(category);
    setForm({
      name: category.name,
      description: category.description || "",
      status: category.status || "Active",
    });
    setFormError("");
    setFormOpen(true);
  };

  const save = async () => {
    setFormError("");

    if (!form.name.trim()) {
      setFormError("Category name is required.");
      return;
    }

    setSaving(true);

    try {
      const reply = editing
        ? await api.put(`/categories/${editing._id}`, form)
        : await api.post("/categories", form);

      push("success", reply.data?.message || "Category saved");
      setFormOpen(false);
      loadCategories();
    } catch (requestError) {
      setFormError(errorMessage(requestError, "Unable to save the category."));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;

    setDeleteLoading(true);

    try {
      const reply = await api.delete(`/categories/${deleting._id}`);

      push("success", reply.data?.message || "Category deleted");
      setDeleting(null);
      loadCategories();
    } catch (requestError) {
      push("error", errorMessage(requestError, "Unable to delete the category."));
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-5 pb-6 text-gray-700">
      <ToastStack toasts={toasts} onClose={dismiss} />

      <PageHeader
        title="Categories"
        subtitle="Group products into simple categories."
      >
        <button
          type="button"
          onClick={loadCategories}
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
          Add category
        </button>
      </PageHeader>

      {error && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      )}

      <div className="rounded-xl border border-gray-100 bg-white">
        <div className="flex flex-col gap-2 border-b border-gray-100 p-4 sm:flex-row sm:items-center">
          <SearchBox
            value={search}
            onChange={setSearch}
            placeholder="Search categories"
            className="sm:max-w-xs"
          />

          <SelectInput
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="sm:w-36"
          >
            <option value="">All status</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </SelectInput>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className={tableHeadClass}>
              <tr>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Description</th>
                <th className="px-4 py-3 text-right">Products</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading || categories.length === 0 ? (
                <EmptyRow
                  colSpan={5}
                  loading={loading}
                  message="No categories yet."
                />
              ) : (
                categories.map((category) => (
                  <tr
                    key={category._id}
                    className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50"
                  >
                    <td className={tableCellClass}>
                      <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                          <Tags size={15} />
                        </span>

                        <span className="font-semibold text-gray-800">
                          {category.name}
                        </span>
                      </div>
                    </td>

                    <td className={`${tableCellClass} max-w-[340px] truncate text-gray-500`}>
                      {category.description || "—"}
                    </td>

                    <td className={`${tableCellClass} text-right`}>
                      {category.productCount ?? 0}
                    </td>

                    <td className={tableCellClass}>
                      <Badge className={statusClass(category.status)}>
                        {category.status}
                      </Badge>
                    </td>

                    <td className={`${tableCellClass} text-right`}>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(category)}
                          className="rounded-lg p-1.5 text-teal-600 hover:bg-teal-50"
                          title="Edit"
                        >
                          <Pencil size={15} />
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleting(category)}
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
      </div>

      <Modal
        open={formOpen}
        title={editing ? "Edit category" : "Add category"}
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
              {editing ? "Save changes" : "Create category"}
            </button>
          </>
        }
      >
        {formError && (
          <p className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {formError}
          </p>
        )}

        <div className="space-y-3">
          <Field label="Category name" required>
            <TextInput
              value={form.name}
              onChange={(event) =>
                setForm((current) => ({ ...current, name: event.target.value }))
              }
              placeholder="e.g. Stationery"
            />
          </Field>

          <Field label="Description">
            <TextArea
              value={form.description}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  description: event.target.value,
                }))
              }
            />
          </Field>

          <Field label="Status">
            <SelectInput
              value={form.status}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  status: event.target.value,
                }))
              }
            >
              <option>Active</option>
              <option>Inactive</option>
            </SelectInput>
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        message={`Delete category ${deleting?.name || ""}? Products must be moved first.`}
        loading={deleteLoading}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
