"use client";

import { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, RefreshCw, Trash2, Truck } from "lucide-react";

import api from "@/lib/axios";

import {
  emptyPagination,
  errorMessage,
  statusClass,
} from "@/lib/inventory";
import type { Pagination, SupplierRow } from "@/lib/inventory";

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
  TextArea,
  TextInput,
  ToastStack,
  tableCellClass,
  tableHeadClass,
  useToasts,
} from "@/components/inventory/ui";

type FormState = {
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  address: string;
  gstNumber: string;
  notes: string;
  status: string;
};

const emptyForm: FormState = {
  name: "",
  contactPerson: "",
  phone: "",
  email: "",
  address: "",
  gstNumber: "",
  notes: "",
  status: "Active",
};

export default function SuppliersPage() {
  const { toasts, push, dismiss } = useToasts();

  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [pagination, setPagination] = useState<Pagination>(emptyPagination);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SupplierRow | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [deleting, setDeleting] = useState<SupplierRow | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadSuppliers = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const reply = await api.get("/suppliers", {
        params: { search, page, limit: 10 },
      });

      setSuppliers(reply.data?.suppliers || []);
      setPagination(reply.data?.pagination || emptyPagination);
    } catch (requestError) {
      setError(errorMessage(requestError, "Unable to load suppliers."));
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    const timer = setTimeout(loadSuppliers, 300);

    return () => clearTimeout(timer);
  }, [loadSuppliers]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setFormError("");
    setFormOpen(true);
  };

  const openEdit = (supplier: SupplierRow) => {
    setEditing(supplier);
    setForm({
      name: supplier.name || "",
      contactPerson: supplier.contactPerson || "",
      phone: supplier.phone || "",
      email: supplier.email || "",
      address: supplier.address || "",
      gstNumber: supplier.gstNumber || "",
      notes: supplier.notes || "",
      status: supplier.status || "Active",
    });
    setFormError("");
    setFormOpen(true);
  };

  const save = async () => {
    setFormError("");

    if (!form.name.trim()) {
      setFormError("Supplier name is required.");
      return;
    }

    setSaving(true);

    try {
      const reply = editing
        ? await api.put(`/suppliers/${editing._id}`, form)
        : await api.post("/suppliers", form);

      push("success", reply.data?.message || "Supplier saved");
      setFormOpen(false);
      loadSuppliers();
    } catch (requestError) {
      setFormError(errorMessage(requestError, "Unable to save the supplier."));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;

    setDeleteLoading(true);

    try {
      const reply = await api.delete(`/suppliers/${deleting._id}`);

      push("success", reply.data?.message || "Supplier deleted");
      setDeleting(null);
      loadSuppliers();
    } catch (requestError) {
      push("error", errorMessage(requestError, "Unable to delete the supplier."));
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-5 pb-6 text-gray-700">
      <ToastStack toasts={toasts} onClose={dismiss} />

      <PageHeader
        title="Suppliers"
        subtitle="Keep the people and shops you buy from."
      >
        <button
          type="button"
          onClick={loadSuppliers}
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
          Add supplier
        </button>
      </PageHeader>

      {error && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      )}

      <div className="rounded-xl border border-gray-100 bg-white">
        <div className="border-b border-gray-100 p-4">
          <SearchBox
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search by name, phone or email"
            className="sm:max-w-sm"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead className={tableHeadClass}>
              <tr>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3">Contact person</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">GST number</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading || suppliers.length === 0 ? (
                <EmptyRow
                  colSpan={7}
                  loading={loading}
                  message="No suppliers yet."
                />
              ) : (
                suppliers.map((supplier) => (
                  <tr
                    key={supplier._id}
                    className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50"
                  >
                    <td className={tableCellClass}>
                      <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                          <Truck size={15} />
                        </span>

                        <div>
                          <p className="font-semibold text-gray-800">
                            {supplier.name}
                          </p>

                          {supplier.address && (
                            <p className="max-w-[220px] truncate text-[11px] text-gray-400">
                              {supplier.address}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className={`${tableCellClass} text-gray-600`}>
                      {supplier.contactPerson || "—"}
                    </td>

                    <td className={`${tableCellClass} text-gray-600`}>
                      {supplier.phone || "—"}
                    </td>

                    <td className={`${tableCellClass} text-gray-600`}>
                      {supplier.email || "—"}
                    </td>

                    <td className={`${tableCellClass} text-gray-600`}>
                      {supplier.gstNumber || "—"}
                    </td>

                    <td className={tableCellClass}>
                      <Badge className={statusClass(supplier.status)}>
                        {supplier.status || "Active"}
                      </Badge>
                    </td>

                    <td className={`${tableCellClass} text-right`}>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(supplier)}
                          className="rounded-lg p-1.5 text-teal-600 hover:bg-teal-50"
                          title="Edit"
                        >
                          <Pencil size={15} />
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleting(supplier)}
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

      <Modal
        open={formOpen}
        wide
        title={editing ? "Edit supplier" : "Add supplier"}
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
              {editing ? "Save changes" : "Create supplier"}
            </button>
          </>
        }
      >
        {formError && (
          <p className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {formError}
          </p>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label="Supplier name" required>
            <TextInput
              value={form.name}
              onChange={(event) =>
                setForm((current) => ({ ...current, name: event.target.value }))
              }
            />
          </Field>

          <Field label="Contact person">
            <TextInput
              value={form.contactPerson}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  contactPerson: event.target.value,
                }))
              }
            />
          </Field>

          <Field label="Phone">
            <TextInput
              value={form.phone}
              onChange={(event) =>
                setForm((current) => ({ ...current, phone: event.target.value }))
              }
            />
          </Field>

          <Field label="Email">
            <TextInput
              type="email"
              value={form.email}
              onChange={(event) =>
                setForm((current) => ({ ...current, email: event.target.value }))
              }
            />
          </Field>

          <Field label="GST number">
            <TextInput
              value={form.gstNumber}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  gstNumber: event.target.value.toUpperCase(),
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

          <Field label="Address" className="sm:col-span-2">
            <TextInput
              value={form.address}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  address: event.target.value,
                }))
              }
            />
          </Field>

          <Field label="Notes" className="sm:col-span-2">
            <TextArea
              value={form.notes}
              onChange={(event) =>
                setForm((current) => ({ ...current, notes: event.target.value }))
              }
            />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        message={`Delete supplier ${deleting?.name || ""}? A supplier with purchases becomes Inactive instead.`}
        loading={deleteLoading}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
