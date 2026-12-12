"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Eye,
  IndianRupee,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  UserCheck,
  Users,
} from "lucide-react";

import api from "@/lib/axios";

import {
  emptyPagination,
  errorMessage,
  formatCurrency,
  formatDate,
  formatNumber,
  todayString,
} from "@/lib/inventory";
import type { Pagination } from "@/lib/inventory";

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

type StudentRow = {
  key: string;
  name: string;
  contact: string;
  attended: boolean;
  repeatCustomer: boolean;
  fees: string;
};

type WorkshopRow = {
  _id: string;
  title: string;
  date: string;
  location?: string;
  notes?: string;
  students: {
    name: string;
    contact?: string;
    attended: boolean;
    repeatCustomer: boolean;
    fees: number;
  }[];
  totalStudents: number;
  attendedCount: number;
  repeatCount: number;
  totalFees: number;
};

let studentRowCount = 0;

// A stable key for each row. No Date or random value, so the
// server render and the browser render use the same key.
const nextRowKey = () => {
  studentRowCount += 1;

  return `student-${studentRowCount}`;
};

const emptyStudent = (): StudentRow => ({
  key: nextRowKey(),
  name: "",
  contact: "",
  attended: true,
  repeatCustomer: false,
  fees: "0",
});

const emptyForm = {
  title: "",
  date: "",
  location: "",
  notes: "",
};

export default function WorkshopsPage() {
  const { toasts, push, dismiss } = useToasts();

  const [workshops, setWorkshops] = useState<WorkshopRow[]>([]);
  const [pagination, setPagination] = useState<Pagination>(emptyPagination);
  const [summary, setSummary] = useState({
    workshops: 0,
    students: 0,
    attended: 0,
    repeat: 0,
    totalFees: 0,
  });

  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<WorkshopRow | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [students, setStudents] = useState<StudentRow[]>([emptyStudent()]);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [viewing, setViewing] = useState<WorkshopRow | null>(null);
  const [deleting, setDeleting] = useState<WorkshopRow | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const loadWorkshops = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const reply = await api.get("/workshops", {
        params: { search, from, to, page, limit: 10 },
      });

      setWorkshops(reply.data?.workshops || []);
      setPagination(reply.data?.pagination || emptyPagination);

      if (reply.data?.summary) setSummary(reply.data.summary);
    } catch (requestError) {
      setError(errorMessage(requestError, "Unable to load workshops."));
    } finally {
      setLoading(false);
    }
  }, [search, from, to, page]);

  useEffect(() => {
    const timer = setTimeout(loadWorkshops, 300);

    return () => clearTimeout(timer);
  }, [loadWorkshops]);

  // Set the current date after mount, so the first render is stable.
  useEffect(() => {
    setForm((current) =>
      current.date ? current : { ...current, date: todayString() }
    );
  }, []);

  const formTotal = useMemo(
    () =>
      students.reduce((sum, student) => sum + (Number(student.fees) || 0), 0),
    [students]
  );

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setStudents([emptyStudent()]);
    setFormError("");
    setFormOpen(true);
  };

  const openEdit = (workshop: WorkshopRow) => {
    setEditing(workshop);
    setForm({
      title: workshop.title,
      date: workshop.date,
      location: workshop.location || "",
      notes: workshop.notes || "",
    });
    setStudents(
      workshop.students.length > 0
        ? workshop.students.map((student) => ({
            key: nextRowKey(),
            name: student.name,
            contact: student.contact || "",
            attended: student.attended,
            repeatCustomer: student.repeatCustomer,
            fees: String(student.fees ?? 0),
          }))
        : [emptyStudent()]
    );
    setFormError("");
    setFormOpen(true);
  };

  const updateStudent = (key: string, patch: Partial<StudentRow>) => {
    setStudents((list) =>
      list.map((student) =>
        student.key === key ? { ...student, ...patch } : student
      )
    );
  };

  const save = async () => {
    setFormError("");

    if (!form.title.trim()) {
      setFormError("Workshop name is required.");
      return;
    }

    if (!form.date) {
      setFormError("Workshop date is required.");
      return;
    }

    const filled = students.filter(
      (student) => student.name.trim() || Number(student.fees) > 0
    );

    if (filled.some((student) => !student.name.trim())) {
      setFormError("Every student row needs a name.");
      return;
    }

    if (Number(students.reduce((sum, s) => sum + (Number(s.fees) || 0), 0)) < 0) {
      setFormError("Fees must be zero or more.");
      return;
    }

    setSaving(true);

    try {
      const payload = {
        ...form,
        students: filled.map((student) => ({
          name: student.name.trim(),
          contact: student.contact.trim(),
          attended: student.attended,
          repeatCustomer: student.repeatCustomer,
          fees: Number(student.fees) || 0,
        })),
      };

      const reply = editing
        ? await api.put(`/workshops/${editing._id}`, payload)
        : await api.post("/workshops", payload);

      push("success", reply.data?.message || "Workshop saved");
      setFormOpen(false);
      loadWorkshops();
    } catch (requestError) {
      setFormError(errorMessage(requestError, "Unable to save the workshop."));
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;

    setDeleteLoading(true);

    try {
      const reply = await api.delete(`/workshops/${deleting._id}`);

      push("success", reply.data?.message || "Workshop deleted");
      setDeleting(null);
      loadWorkshops();
    } catch (requestError) {
      push("error", errorMessage(requestError, "Unable to delete the workshop."));
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="space-y-5 pb-6 text-gray-700">
      <ToastStack toasts={toasts} onClose={dismiss} />

      <PageHeader
        title="Workshops"
        subtitle="Keep each workshop and the students who joined it."
      >
        <button
          type="button"
          onClick={loadWorkshops}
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
          Add workshop
        </button>
      </PageHeader>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Workshops"
          value={formatNumber(summary.workshops)}
          icon={CalendarDays}
          tone="blue"
        />

        <StatCard
          label="Students"
          value={formatNumber(summary.students)}
          icon={Users}
          tone="violet"
        />

        <StatCard
          label="Attended"
          value={formatNumber(summary.attended)}
          icon={UserCheck}
          tone="emerald"
        />

        <StatCard
          label="Total fees collected"
          value={formatCurrency(summary.totalFees)}
          icon={IndianRupee}
          tone="orange"
          hint={`${formatNumber(summary.repeat)} repeated customers`}
        />
      </div>

      {error && (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      )}

      <div className="rounded-xl border border-gray-100 bg-white">
        <div className="flex flex-col gap-2 border-b border-gray-100 p-4 sm:flex-row sm:flex-wrap sm:items-center">
          <SearchBox
            value={search}
            onChange={(value) => {
              setSearch(value);
              setPage(1);
            }}
            placeholder="Search workshop or student"
            className="sm:max-w-xs"
          />

          <TextInput
            type="date"
            value={from}
            onChange={(event) => {
              setFrom(event.target.value);
              setPage(1);
            }}
            className="sm:w-40"
            title="From date"
          />

          <TextInput
            type="date"
            value={to}
            onChange={(event) => {
              setTo(event.target.value);
              setPage(1);
            }}
            className="sm:w-40"
            title="To date"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[940px] text-sm">
            <thead className={tableHeadClass}>
              <tr>
                <th className="px-4 py-3">Workshop</th>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3 text-right">Students</th>
                <th className="px-4 py-3 text-right">Attended</th>
                <th className="px-4 py-3 text-right">Repeated</th>
                <th className="px-4 py-3 text-right">Fees collected</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>

            <tbody>
              {loading || workshops.length === 0 ? (
                <EmptyRow
                  colSpan={7}
                  loading={loading}
                  message="No workshops yet. Add your first workshop."
                />
              ) : (
                workshops.map((workshop) => (
                  <tr
                    key={workshop._id}
                    className="border-b border-gray-50 last:border-0 hover:bg-gray-50/50"
                  >
                    <td className={tableCellClass}>
                      <p className="font-semibold text-gray-800">
                        {workshop.title}
                      </p>

                      <p className="text-[11px] text-gray-400">
                        {workshop.location || "No location"}
                      </p>
                    </td>

                    <td className={`${tableCellClass} text-gray-600`}>
                      {formatDate(workshop.date)}
                    </td>

                    <td className={`${tableCellClass} text-right`}>
                      {formatNumber(workshop.totalStudents)}
                    </td>

                    <td className={`${tableCellClass} text-right text-emerald-700`}>
                      {formatNumber(workshop.attendedCount)}
                    </td>

                    <td className={`${tableCellClass} text-right text-violet-700`}>
                      {formatNumber(workshop.repeatCount)}
                    </td>

                    <td className={`${tableCellClass} text-right font-semibold text-gray-900`}>
                      {formatCurrency(workshop.totalFees)}
                    </td>

                    <td className={`${tableCellClass} text-right`}>
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setViewing(workshop)}
                          className="rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
                          title="View"
                        >
                          <Eye size={15} />
                        </button>

                        <button
                          type="button"
                          onClick={() => openEdit(workshop)}
                          className="rounded-lg p-1.5 text-teal-600 hover:bg-teal-50"
                          title="Edit"
                        >
                          <Pencil size={15} />
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleting(workshop)}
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
        title={editing ? "Edit workshop" : "Add workshop"}
        subtitle="Add every student, the fees, and if they joined before."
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
              {editing ? "Save changes" : "Create workshop"}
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
          <Field label="Workshop name" required className="sm:col-span-2">
            <TextInput
              value={form.title}
              onChange={(event) =>
                setForm((current) => ({ ...current, title: event.target.value }))
              }
              placeholder="e.g. Spoken English Workshop"
            />
          </Field>

          <Field label="Date of workshop" required>
            <TextInput
              type="date"
              value={form.date}
              onChange={(event) =>
                setForm((current) => ({ ...current, date: event.target.value }))
              }
            />
          </Field>

          <Field label="Location">
            <TextInput
              value={form.location}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  location: event.target.value,
                }))
              }
            />
          </Field>

          <Field label="Notes" className="sm:col-span-2">
            <TextInput
              value={form.notes}
              onChange={(event) =>
                setForm((current) => ({ ...current, notes: event.target.value }))
              }
            />
          </Field>
        </div>

        <div className="mt-4 overflow-x-auto rounded-lg border border-gray-100">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
              <tr>
                <th className="px-3 py-2 text-left">Student name</th>
                <th className="px-3 py-2 text-left">Contact details</th>
                <th className="px-3 py-2 text-center">Attended</th>
                <th className="px-3 py-2 text-center">Repeated customer</th>
                <th className="px-3 py-2 text-right">Fees collected</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>

            <tbody>
              {students.map((student) => (
                <tr key={student.key} className="border-t border-gray-100">
                  <td className="px-3 py-2">
                    <input
                      value={student.name}
                      onChange={(event) =>
                        updateStudent(student.key, { name: event.target.value })
                      }
                      placeholder="Student name"
                      className={`${controlClass} py-2`}
                    />
                  </td>

                  <td className="px-3 py-2">
                    <input
                      value={student.contact}
                      onChange={(event) =>
                        updateStudent(student.key, {
                          contact: event.target.value,
                        })
                      }
                      placeholder="Phone or email"
                      className={`${controlClass} py-2`}
                    />
                  </td>

                  <td className="px-3 py-2 text-center">
                    <input
                      type="checkbox"
                      checked={student.attended}
                      onChange={(event) =>
                        updateStudent(student.key, {
                          attended: event.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-teal-600"
                      title="Attended workshop"
                    />
                  </td>

                  <td className="px-3 py-2 text-center">
                    <input
                      type="checkbox"
                      checked={student.repeatCustomer}
                      onChange={(event) =>
                        updateStudent(student.key, {
                          repeatCustomer: event.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-violet-600"
                      title="Repeated customer"
                    />
                  </td>

                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={student.fees}
                      onChange={(event) =>
                        updateStudent(student.key, { fees: event.target.value })
                      }
                      className={`${controlClass} w-28 py-2 text-right`}
                    />
                  </td>

                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() =>
                        setStudents((list) =>
                          list.length === 1
                            ? [emptyStudent()]
                            : list.filter((row) => row.key !== student.key)
                        )
                      }
                      className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                      aria-label="Remove student"
                    >
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setStudents((list) => [...list, emptyStudent()])}
            className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-gray-300 px-3 py-2 text-xs font-semibold text-teal-700 hover:border-teal-500 hover:bg-teal-50"
          >
            <Plus size={14} />
            Add student
          </button>

          <p className="text-sm font-semibold text-gray-800">
            Total fees: {formatCurrency(formTotal)}
          </p>
        </div>
      </Modal>

      {/* VIEW */}
      <Modal
        open={Boolean(viewing)}
        wide
        title={viewing?.title || "Workshop"}
        subtitle={
          viewing
            ? `${formatDate(viewing.date)} · ${viewing.totalStudents} students`
            : ""
        }
        onClose={() => setViewing(null)}
      >
        {viewing && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2 text-xs">
              <Badge className="border-teal-200 bg-teal-50 text-teal-700">
                Attended {formatNumber(viewing.attendedCount)}
              </Badge>

              <Badge className="border-violet-200 bg-violet-50 text-violet-700">
                Repeated {formatNumber(viewing.repeatCount)}
              </Badge>

              <Badge className="border-emerald-200 bg-emerald-50 text-emerald-700">
                Fees {formatCurrency(viewing.totalFees)}
              </Badge>
            </div>

            {viewing.location && (
              <p className="text-xs text-gray-500">
                Location: {viewing.location}
              </p>
            )}

            {viewing.notes && (
              <p className="rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-600">
                {viewing.notes}
              </p>
            )}

            <div className="overflow-x-auto rounded-lg border border-gray-100">
              <table className="w-full min-w-[600px] text-sm">
                <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
                  <tr>
                    <th className="px-3 py-2 text-left">Student</th>
                    <th className="px-3 py-2 text-left">Contact</th>
                    <th className="px-3 py-2 text-center">Attended</th>
                    <th className="px-3 py-2 text-center">Repeated</th>
                    <th className="px-3 py-2 text-right">Fees</th>
                  </tr>
                </thead>

                <tbody>
                  {viewing.students.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-3 py-6 text-center text-sm text-gray-400">
                        No students added.
                      </td>
                    </tr>
                  ) : (
                    viewing.students.map((student, index) => (
                      <tr
                        key={`${student.name}-${index}`}
                        className="border-t border-gray-100"
                      >
                        <td className="px-3 py-2 font-medium text-gray-800">
                          {student.name}
                        </td>

                        <td className="px-3 py-2 text-gray-600">
                          {student.contact || "—"}
                        </td>

                        <td className="px-3 py-2 text-center">
                          <span
                            className={
                              student.attended
                                ? "font-semibold text-emerald-700"
                                : "text-gray-400"
                            }
                          >
                            {student.attended ? "Yes" : "No"}
                          </span>
                        </td>

                        <td className="px-3 py-2 text-center">
                          <span
                            className={
                              student.repeatCustomer
                                ? "font-semibold text-violet-700"
                                : "text-gray-400"
                            }
                          >
                            {student.repeatCustomer ? "Yes" : "No"}
                          </span>
                        </td>

                        <td className="px-3 py-2 text-right font-semibold text-gray-800">
                          {formatCurrency(student.fees)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>

                <tfoot>
                  <tr className="border-t border-gray-200 bg-gray-50">
                    <td colSpan={4} className="px-3 py-2 text-right text-xs font-semibold uppercase tracking-wide text-gray-500">
                      Total amount
                    </td>

                    <td className="px-3 py-2 text-right font-bold text-gray-900">
                      {formatCurrency(viewing.totalFees)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleting)}
        message={`Delete workshop ${deleting?.title || ""}? Its student list and fees are removed too.`}
        loading={deleteLoading}
        onCancel={() => setDeleting(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
