
"use client";

import { useEffect, useMemo, useState } from "react";
import { Loader2, Plus, Trash2 } from "lucide-react";

import api from "@/lib/axios";

import {
  PAYMENT_METHODS,
  errorMessage,
  formatCurrency,
  todayString,
} from "@/lib/inventory";

import type {
  BillRow,
  CustomerRow,
  ProductRow,
  SupplierRow,
} from "@/lib/inventory";

import {
  Field,
  Modal,
  SelectInput,
  Spinner,
  TextArea,
  TextInput,
  controlClass,
} from "./ui";

type Mode = "purchase" | "sale";

type Line = {
  key: string;
  productId: string;
  quantity: string;
  rate: string;
  discount: string;
  gstPercentage: string;
};

const emptyLine = (): Line => ({
  key: `${Date.now()}-${Math.random()}`,
  productId: "",
  quantity: "1",
  rate: "",
  discount: "0",
  gstPercentage: "0",
});

const round2 = (value: number) => Math.round(value * 100) / 100;

export default function BillForm({
  mode,
  open,
  initial,
  onClose,
  onSaved,
}: {
  mode: Mode;
  open: boolean;
  initial: BillRow | null;
  onClose: () => void;
  onSaved: (message: string) => void;
}) {
  const isPurchase = mode === "purchase";

  const [products, setProducts] = useState<ProductRow[]>([]);
  const [suppliers, setSuppliers] = useState<SupplierRow[]>([]);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);

  const [partyId, setPartyId] = useState("");
  const [partyName, setPartyName] = useState("");

  // Initialize with a stable value during prerender.
  const [date, setDate] = useState("");

  const [paymentMethod, setPaymentMethod] = useState("Cash");
  const [paidAmount, setPaidAmount] = useState("0");
  const [notes, setNotes] = useState("");
  const [lines, setLines] = useState<Line[]>([]);

  const [loadingOptions, setLoadingOptions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;

    setError("");

    if (initial) {
      setPartyId(
        (isPurchase ? initial.supplierId : initial.customerId) || ""
      );

      setPartyName(
        (isPurchase ? initial.supplierName : initial.customerName) || ""
      );

      setDate(
        (isPurchase ? initial.purchaseDate : initial.salesDate) ||
          todayString()
      );

      setPaymentMethod(initial.paymentMethod || "Cash");
      setPaidAmount(String(initial.paidAmount ?? 0));
      setNotes(initial.notes || "");

      setLines(
        (initial.items || []).map((item) => ({
          key: `${item.productId}-${Math.random()}`,
          productId: item.productId,
          quantity: String(item.quantity),
          rate: String(item.rate),
          discount: String(item.discount || 0),
          gstPercentage: String(item.gstPercentage || 0),
        }))
      );
    } else {
      setPartyId("");
      setPartyName("");
      setDate(todayString());
      setPaymentMethod("Cash");
      setPaidAmount("0");
      setNotes("");
      setLines([emptyLine()]);
    }

    const loadOptions = async () => {
      setLoadingOptions(true);

      try {
        const [productReply, partyReply] = await Promise.all([
          api.get("/products", {
            params: { limit: 200, status: "Active" },
          }),

          api.get(isPurchase ? "/suppliers" : "/customers", {
            params: { all: "true" },
          }),
        ]);

        setProducts(productReply.data?.products || []);

        if (isPurchase) {
          setSuppliers(partyReply.data?.suppliers || []);
        } else {
          setCustomers(partyReply.data?.customers || []);
        }
      } catch (requestError) {
        setError(errorMessage(requestError, "Unable to load form data."));
      } finally {
        setLoadingOptions(false);
      }
    };

    loadOptions();
  }, [open, initial, isPurchase]);

  const productById = useMemo(
    () => new Map(products.map((product) => [product._id, product])),
    [products]
  );

  const computed = useMemo(() => {
    const items = lines.map((line) => {
      const product = productById.get(line.productId);

      const quantity = Number(line.quantity) || 0;
      const rate = Number(line.rate) || 0;
      const discount = Number(line.discount) || 0;
      const gstPercentage = Number(line.gstPercentage) || 0;

      const gross = quantity * rate;
      const taxable = Math.max(gross - discount, 0);
      const gstAmount = (taxable * gstPercentage) / 100;

      return {
        product,
        quantity,
        rate,
        discount,
        gstPercentage,
        taxable,
        gstAmount: round2(gstAmount),
        total: round2(taxable + gstAmount),
      };
    });

    const subtotal = round2(
      items.reduce(
        (sum, item) => sum + item.quantity * item.rate,
        0
      )
    );

    const discountTotal = round2(
      items.reduce(
        (sum, item) =>
          sum +
          Math.min(item.discount, item.quantity * item.rate),
        0
      )
    );

    const gstTotal = round2(
      items.reduce((sum, item) => sum + item.gstAmount, 0)
    );

    const grandTotal = round2(
      subtotal - discountTotal + gstTotal
    );

    return {
      items,
      subtotal,
      discountTotal,
      gstTotal,
      grandTotal,
    };
  }, [lines, productById]);

  const paid = Number(paidAmount) || 0;

  const balance = round2(
    Math.max(computed.grandTotal - paid, 0)
  );

  const updateLine = (key: string, patch: Partial<Line>) => {
    setLines((list) =>
      list.map((line) =>
        line.key === key ? { ...line, ...patch } : line
      )
    );
  };

  const pickProduct = (key: string, productId: string) => {
    const product = productById.get(productId);

    updateLine(key, {
      productId,
      rate: product
        ? String(
            isPurchase
              ? product.purchaseRate
              : product.salesRate
          )
        : "",
      gstPercentage: product
        ? String(product.gstPercentage || 0)
        : "0",
    });
  };

  const submit = async () => {
    setError("");

    const party = isPurchase ? suppliers : customers;

    const selectedParty = party.find(
      (item) => item._id === partyId
    );

    const name = selectedParty?.name || partyName.trim();

    if (!name) {
      setError(
        isPurchase
          ? "Select a supplier."
          : "Select a customer."
      );
      return;
    }

    if (!date) {
      setError("Please select a bill date.");
      return;
    }

    const items = lines.filter((line) => line.productId);

    if (items.length === 0) {
      setError("Add at least one product.");
      return;
    }

    if (items.some((line) => Number(line.quantity) <= 0)) {
      setError("Every quantity must be more than zero.");
      return;
    }

    if (items.some((line) => Number(line.rate) < 0)) {
      setError("Product rate cannot be negative.");
      return;
    }

    if (paid < 0) {
      setError("Paid amount cannot be negative.");
      return;
    }

    if (paid > computed.grandTotal + 0.01) {
      setError("Paid amount cannot be more than the grand total.");
      return;
    }

    setSaving(true);

    try {
      const payload: Record<string, unknown> = {
        [isPurchase ? "supplierId" : "customerId"]:
          partyId || null,

        [isPurchase ? "supplierName" : "customerName"]: name,

        [isPurchase ? "purchaseDate" : "salesDate"]: date,

        paymentMethod,
        paidAmount: paid,
        notes,

        items: items.map((line) => ({
          productId: line.productId,
          quantity: Number(line.quantity),
          rate: Number(line.rate),
          discount: Number(line.discount) || 0,
          gstPercentage: Number(line.gstPercentage) || 0,
        })),
      };

      const url = isPurchase ? "/purchases" : "/sales";

      const reply = initial
        ? await api.put(`${url}/${initial._id}`, payload)
        : await api.post(url, payload);

      onSaved(
        reply.data?.message ||
          `${isPurchase ? "Purchase" : "Sale"} saved successfully`
      );
    } catch (requestError) {
      setError(
        errorMessage(requestError, "Unable to save this bill.")
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      wide
      title={
        initial
          ? `Edit ${isPurchase ? "purchase" : "sale"} ${initial.invoiceNumber}`
          : isPurchase
            ? "New purchase"
            : "New sale"
      }
      subtitle={
        initial
          ? "The old stock movement is reversed, then the new one is applied."
          : isPurchase
            ? "Saving this purchase increases product stock."
            : "Saving this sale decreases product stock."
      }
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-gray-200 bg-white px-4 py-2 text-xs font-semibold text-gray-600 hover:bg-gray-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={submit}
            disabled={saving || loadingOptions || !date}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
          >
            {saving && <Spinner size={14} />}
            {initial ? "Save changes" : "Save"}
          </button>
        </>
      }
    >
      {error && (
        <p className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-700">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Field label={isPurchase ? "Supplier" : "Customer"} required>
          <SelectInput
            value={partyId}
            onChange={(event) => setPartyId(event.target.value)}
            disabled={loadingOptions}
          >
            <option value="">
              {isPurchase ? "Select a supplier" : "Select a customer"}
            </option>

            {(isPurchase ? suppliers : customers).map((party) => (
              <option key={party._id} value={party._id}>
                {party.name}
              </option>
            ))}
          </SelectInput>
        </Field>

        <Field label={isPurchase ? "Purchase date" : "Sales date"} required>
          <TextInput
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </Field>

        <Field label="Payment method">
          <SelectInput
            value={paymentMethod}
            onChange={(event) => setPaymentMethod(event.target.value)}
          >
            {PAYMENT_METHODS.map((method) => (
              <option key={method}>{method}</option>
            ))}
          </SelectInput>
        </Field>
      </div>

      {!partyId && (
        <div className="mt-3">
          <Field
            label={
              isPurchase
                ? "Or type a supplier name"
                : "Or type a customer name"
            }
            hint="A name is enough when the party is not in the list."
          >
            <TextInput
              value={partyName}
              onChange={(event) => setPartyName(event.target.value)}
              placeholder={
                isPurchase ? "Supplier name" : "Customer name"
              }
            />
          </Field>
        </div>
      )}

      {/* ITEMS */}
      <div className="mt-4 overflow-x-auto rounded-lg border border-gray-100">
        <table className="w-full min-w-[820px] text-sm">
          <thead className="bg-gray-50 text-[11px] font-semibold uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-3 py-2 text-left">Product</th>
              <th className="px-3 py-2 text-right">Quantity</th>
              <th className="px-3 py-2 text-right">Rate</th>
              <th className="px-3 py-2 text-right">Discount</th>
              <th className="px-3 py-2 text-right">GST %</th>
              <th className="px-3 py-2 text-right">Total</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>

          <tbody>
            {lines.map((line, index) => {
              const item = computed.items[index];
              const product = item?.product;

              return (
                <tr key={line.key} className="border-t border-gray-100">
                  <td className="px-3 py-2">
                    <select
                      value={line.productId}
                      onChange={(event) =>
                        pickProduct(line.key, event.target.value)
                      }
                      className={`${controlClass} min-w-[190px] py-2`}
                    >
                      <option value="">Select product</option>

                      {products.map((row) => (
                        <option key={row._id} value={row._id}>
                          {row.name} ({row.sku})
                        </option>
                      ))}
                    </select>

                    {product && (
                      <p className="mt-1 text-[10px] text-gray-400">
                        In stock: {product.availableStock} {product.unit}
                      </p>
                    )}
                  </td>

                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min="0.001"
                      step="any"
                      value={line.quantity}
                      onChange={(event) =>
                        updateLine(line.key, {
                          quantity: event.target.value,
                        })
                      }
                      className={`${controlClass} w-24 py-2 text-right`}
                    />
                  </td>

                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={line.rate}
                      onChange={(event) =>
                        updateLine(line.key, {
                          rate: event.target.value,
                        })
                      }
                      className={`${controlClass} w-24 py-2 text-right`}
                    />
                  </td>

                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={line.discount}
                      onChange={(event) =>
                        updateLine(line.key, {
                          discount: event.target.value,
                        })
                      }
                      className={`${controlClass} w-24 py-2 text-right`}
                    />
                  </td>

                  <td className="px-3 py-2">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="any"
                      value={line.gstPercentage}
                      onChange={(event) =>
                        updateLine(line.key, {
                          gstPercentage: event.target.value,
                        })
                      }
                      className={`${controlClass} w-20 py-2 text-right`}
                    />
                  </td>

                  <td className="px-3 py-2 text-right text-sm font-semibold text-gray-700">
                    {formatCurrency(item?.total || 0)}
                  </td>

                  <td className="px-3 py-2">
                    <button
                      type="button"
                      onClick={() =>
                        setLines((list) =>
                          list.length === 1
                            ? [emptyLine()]
                            : list.filter((row) => row.key !== line.key)
                        )
                      }
                      className="rounded-lg p-1.5 text-rose-500 hover:bg-rose-50"
                      aria-label="Remove line"
                    >
                      <Trash2 size={15} />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <button
        type="button"
        onClick={() =>
          setLines((list) => [...list, emptyLine()])
        }
        className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-dashed border-gray-300 px-3 py-2 text-xs font-semibold text-teal-700 hover:border-teal-500 hover:bg-teal-50"
      >
        <Plus size={14} />
        Add product
      </button>

      {/* TOTALS */}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:justify-between">
        <div className="sm:max-w-xs sm:flex-1">
          <Field label="Notes">
            <TextArea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Optional note"
            />
          </Field>
        </div>

        <div className="min-w-[260px] rounded-lg border border-gray-100 bg-gray-50/60 p-3 text-sm">
          <Row
            label="Subtotal"
            value={formatCurrency(computed.subtotal)}
          />

          <Row
            label="Discount"
            value={`- ${formatCurrency(computed.discountTotal)}`}
          />

          <Row
            label="GST"
            value={formatCurrency(computed.gstTotal)}
          />

          <div className="my-2 border-t border-gray-200" />

          <Row
            label="Grand total"
            value={formatCurrency(computed.grandTotal)}
            strong
          />

          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-xs text-gray-500">Paid amount</span>

            <input
              type="number"
              min="0"
              step="any"
              value={paidAmount}
              onChange={(event) => setPaidAmount(event.target.value)}
              className={`${controlClass} w-28 py-1.5 text-right`}
            />
          </div>

          <div className="mt-1 flex items-center justify-between">
            <span className="text-xs text-gray-500">Balance</span>

            <span className="text-sm font-semibold text-rose-600">
              {formatCurrency(balance)}
            </span>
          </div>
        </div>
      </div>

      {loadingOptions && (
        <p className="mt-3 inline-flex items-center gap-2 text-[11px] text-gray-400">
          <Loader2 size={12} className="animate-spin" />
          Loading products and contacts...
        </p>
      )}
    </Modal>
  );
}

function Row({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="flex items-center justify-between py-0.5">
      <span
        className={
          strong
            ? "text-sm font-bold text-gray-800"
            : "text-xs text-gray-500"
        }
      >
        {label}
      </span>

      <span
        className={
          strong
            ? "text-base font-bold text-gray-900"
            : "text-xs font-semibold text-gray-700"
        }
      >
        {value}
      </span>
    </div>
  );
}
