"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";

import {
  Clock3,
  Edit3,
  ListChecks,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";

import api from "@/lib/axios";

/* =========================================================
   TYPES
========================================================= */

export interface SyllabusModule {
  _id: string;
  title: string;
  description?: string;
  topics: string[];
  duration?: number;
  order: number;
}

interface SyllabusForm {
  title: string;
  description: string;
  topics: string; // one topic per line
  duration: number | "";
  order: number | "";
}

interface SyllabusCourse {
  _id: string;
  title: string;
}

const emptyForm: SyllabusForm = {
  title: "",
  description: "",
  topics: "",
  duration: "",
  order: "",
};

const inputClass =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-100";

const getMessage = (error: unknown, fallback: string) => {
  const err = error as {
    response?: { data?: { message?: string } };
    message?: string;
  };

  return err?.response?.data?.message || err?.message || fallback;
};

const sortModules = (list: SyllabusModule[]) =>
  [...list].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

/* =========================================================
   SYLLABUS MODAL
========================================================= */

export default function SyllabusModal({
  course,
  onClose,
  onChanged,
}: {
  course: SyllabusCourse;
  onClose: () => void;
  /** Called with the new module count after add / delete */
  onChanged?: (count: number) => void;
}) {
  const [modules, setModules] = useState<SyllabusModule[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editing, setEditing] = useState<SyllabusModule | null>(null);
  const [form, setForm] = useState<SyllabusForm>(emptyForm);

  /* ---------- Load syllabus ---------- */

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        setLoading(true);
        setError("");

        const response = await api.get(`/courses/${course._id}/syllabus`);
        const list: SyllabusModule[] = response.data?.syllabus || [];

        if (!cancelled) setModules(sortModules(list));
      } catch (err) {
        if (!cancelled) setError(getMessage(err, "Unable to load syllabus."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [course._id]);

  const totalDuration = useMemo(
    () => modules.reduce((sum, item) => sum + (Number(item.duration) || 0), 0),
    [modules]
  );

  /* ---------- Form helpers ---------- */

  function openAdd() {
    setEditing(null);
    setForm({ ...emptyForm, order: modules.length + 1 });
    setError("");
    setIsFormOpen(true);
  }

  function openEdit(module: SyllabusModule) {
    setEditing(module);
    setForm({
      title: module.title || "",
      description: module.description || "",
      topics: (module.topics || []).join("\n"),
      duration: module.duration ?? "",
      order: module.order ?? "",
    });
    setError("");
    setIsFormOpen(true);
  }

  function closeForm() {
    if (saving) return;

    setIsFormOpen(false);
    setEditing(null);
    setForm(emptyForm);
  }

  function updateForm<K extends keyof SyllabusForm>(
    key: K,
    value: SyllabusForm[K]
  ) {
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  /* ---------- Save (add / update) ---------- */

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!form.title.trim()) {
      setError("Module title is required.");
      return;
    }

    const payload = {
      title: form.title.trim(),
      description: form.description.trim(),
      topics: form.topics
        .split("\n")
        .map((topic) => topic.trim())
        .filter(Boolean),
      duration: Number(form.duration) || 0,
      ...(form.order !== "" && { order: Number(form.order) }),
    };

    try {
      setSaving(true);
      setError("");

      const response = editing
        ? await api.put(
            `/courses/${course._id}/syllabus/${editing._id}`,
            payload
          )
        : await api.post(`/courses/${course._id}/syllabus`, payload);

      const list: SyllabusModule[] = response.data?.syllabus || [];

      setModules(sortModules(list));
      onChanged?.(list.length);

      setIsFormOpen(false);
      setEditing(null);
      setForm(emptyForm);
    } catch (err) {
      setError(getMessage(err, "Unable to save module."));
    } finally {
      setSaving(false);
    }
  }

  /* ---------- Delete ---------- */

  async function handleDelete(module: SyllabusModule) {
    try {
      setDeletingId(module._id);
      setError("");

      const response = await api.delete(
        `/courses/${course._id}/syllabus/${module._id}`
      );

      const list: SyllabusModule[] = response.data?.syllabus || [];

      setModules(sortModules(list));
      onChanged?.(list.length);
    } catch (err) {
      setError(getMessage(err, "Unable to delete module."));
    } finally {
      setDeletingId(null);
      setConfirmId(null);
    }
  }

  /* ---------- Render ---------- */

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* HEADER */}

        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white">
              <ListChecks size={19} />
            </div>

            <div className="min-w-0">
              <h2 className="text-lg font-bold text-slate-900">
                Syllabus management
              </h2>

              <p className="mt-0.5 truncate text-xs text-slate-500">
                {course.title}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!isFormOpen && (
              <button
                type="button"
                onClick={openAdd}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white hover:bg-slate-800"
              >
                <Plus size={16} />
                Add module
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              aria-label="Close"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            >
              <X size={19} />
            </button>
          </div>
        </div>

        {/* SUMMARY */}

        {!loading && modules.length > 0 && (
          <div className="flex flex-wrap gap-2 border-b border-slate-200 bg-slate-50 px-5 py-3 text-xs font-medium sm:px-6">
            <span className="rounded-full bg-slate-200 px-2.5 py-1 text-slate-700">
              {modules.length} {modules.length === 1 ? "module" : "modules"}
            </span>

            <span className="rounded-full bg-slate-200 px-2.5 py-1 text-slate-700">
              {totalDuration} hours total
            </span>
          </div>
        )}

        {/* ERROR */}

        {error && (
          <div className="mx-5 mt-4 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 sm:mx-6">
            <span>{error}</span>

            <button
              type="button"
              onClick={() => setError("")}
              aria-label="Dismiss"
              className="shrink-0 text-red-500 hover:text-red-700"
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* BODY */}

        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          {isFormOpen ? (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h3 className="text-sm font-semibold text-slate-900">
                {editing ? "Edit module" : "New module"}
              </h3>

              <div className="grid gap-4 sm:grid-cols-[1fr_7rem_7rem]">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Title <span className="text-red-500">*</span>
                  </label>

                  <input
                    type="text"
                    value={form.title}
                    onChange={(event) => updateForm("title", event.target.value)}
                    placeholder="e.g. Introduction to React"
                    className={inputClass}
                    autoFocus
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Hours
                  </label>

                  <input
                    type="number"
                    min="0"
                    value={form.duration}
                    onChange={(event) =>
                      updateForm(
                        "duration",
                        event.target.value === ""
                          ? ""
                          : Number(event.target.value)
                      )
                    }
                    placeholder="4"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">
                    Order
                  </label>

                  <input
                    type="number"
                    min="1"
                    value={form.order}
                    onChange={(event) =>
                      updateForm(
                        "order",
                        event.target.value === ""
                          ? ""
                          : Number(event.target.value)
                      )
                    }
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Description
                </label>

                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(event) =>
                    updateForm("description", event.target.value)
                  }
                  placeholder="What this module covers..."
                  className={`${inputClass} resize-none`}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">
                  Topics
                </label>

                <textarea
                  rows={5}
                  value={form.topics}
                  onChange={(event) => updateForm("topics", event.target.value)}
                  placeholder={"One topic per line\nJSX basics\nProps and state"}
                  className={`${inputClass} resize-none`}
                />

                <p className="mt-1.5 text-xs text-slate-500">
                  Put each topic on its own line.
                </p>
              </div>

              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeForm}
                  disabled={saving}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {saving && <Loader2 size={16} className="animate-spin" />}
                  {editing ? "Save changes" : "Add module"}
                </button>
              </div>
            </form>
          ) : loading ? (
            <div className="flex min-h-48 items-center justify-center gap-2 text-sm text-slate-500">
              <Loader2 size={18} className="animate-spin" />
              Loading syllabus...
            </div>
          ) : modules.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 py-12 text-center">
              <p className="text-sm font-semibold text-slate-900">
                No modules yet
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Add the first module to build this course's syllabus.
              </p>

              <button
                type="button"
                onClick={openAdd}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Plus size={15} />
                Add module
              </button>
            </div>
          ) : (
            <ol className="space-y-3">
              {modules.map((module, index) => (
                <li
                  key={module._id}
                  className="relative rounded-xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-sm font-bold text-slate-700">
                        {index + 1}
                      </div>

                      <div className="min-w-0">
                        <h4 className="text-sm font-semibold text-slate-900">
                          {module.title}
                        </h4>

                        {module.description && (
                          <p className="mt-1 text-sm text-slate-600">
                            {module.description}
                          </p>
                        )}

                        {module.topics?.length > 0 && (
                          <ul className="mt-3 flex flex-wrap gap-1.5">
                            {module.topics.map((topic, topicIndex) => (
                              <li
                                key={`${module._id}-${topicIndex}`}
                                className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600"
                              >
                                {topic}
                              </li>
                            ))}
                          </ul>
                        )}

                        {Number(module.duration) > 0 && (
                          <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-slate-500">
                            <Clock3 size={13} />
                            {module.duration}{" "}
                            {module.duration === 1 ? "hour" : "hours"}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEdit(module)}
                        aria-label={`Edit ${module.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
                      >
                        <Edit3 size={14} />
                      </button>

                      <button
                        type="button"
                        onClick={() => setConfirmId(module._id)}
                        aria-label={`Delete ${module.title}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>

                  {confirmId === module._id && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
                      <span>Delete this module?</span>

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmId(null)}
                          className="rounded-md border border-red-200 bg-white px-2.5 py-1 font-semibold text-slate-700"
                        >
                          Cancel
                        </button>

                        <button
                          type="button"
                          onClick={() => handleDelete(module)}
                          disabled={deletingId === module._id}
                          className="inline-flex items-center gap-1.5 rounded-md bg-red-600 px-2.5 py-1 font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                        >
                          {deletingId === module._id && (
                            <Loader2 size={12} className="animate-spin" />
                          )}
                          Delete
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}