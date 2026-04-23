import React, { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FiArrowLeft, FiClock, FiCopy, FiMapPin, FiPackage, FiRefreshCw, FiSearch, FiTruck } from "react-icons/fi";
import { ordersApi } from "../services/ordersApi";

const TRACKING_STEPS = ["Placed", "Confirmed", "Processing", "Shipped", "Out for Delivery", "Delivered"];

const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
};

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString([], { dateStyle: "medium" });
};

function StepPill({ active, label, time, user }) {
  return (
    <div className={`rounded-2xl border p-4 ${active ? "border-slate-950 bg-slate-950 text-white" : "border-slate-200 bg-white text-slate-900"}`}>
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-sm font-semibold">{label}</p>
          <p className={`mt-1 text-xs ${active ? "text-slate-300" : "text-slate-500"}`}>{time ? formatDateTime(time) : "Waiting for update"}</p>
        </div>
        <FiClock className={active ? "text-white" : "text-slate-400"} />
      </div>
      <p className={`mt-3 text-xs ${active ? "text-slate-300" : "text-slate-500"}`}>Updated by {user || "system"}</p>
    </div>
  );
}

export default function TrackOrderPage() {
  const { orderId: routeOrderId } = useParams();
  const navigate = useNavigate();
  const [orderId, setOrderId] = useState(routeOrderId || "");
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (routeOrderId) {
      setOrderId(routeOrderId);
      void handleSearch(routeOrderId);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeOrderId]);

  const timeline = useMemo(() => {
    const historyMap = new Map((order?.trackingHistory || []).map((entry) => [entry.status, entry]));
    return TRACKING_STEPS.map((step) => {
      const entry = historyMap.get(step);
      return {
        status: step,
        entry,
        done: Boolean(entry) || TRACKING_STEPS.indexOf(step) <= TRACKING_STEPS.indexOf(order?.trackingStatus || "Placed"),
      };
    });
  }, [order]);

  const handleSearch = async (value = orderId) => {
    const lookup = String(value || "").trim();
    if (!lookup) {
      setError("Enter an order ID to track.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const result = await ordersApi.trackByOrderId(lookup);
      setOrder(result || null);
    } catch (err) {
      console.error("Track order failed", err);
      setOrder(null);
      setError(err.response?.data?.message || "Unable to locate that order.");
    } finally {
      setLoading(false);
    }
  };

  const copyId = async () => {
    if (!order?.orderId) return;
    await navigator.clipboard.writeText(order.orderId);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="relative min-h-[calc(100vh-120px)] overflow-hidden bg-[radial-gradient(circle_at_top_right,_rgba(15,23,42,0.08),_transparent_30%),linear-gradient(180deg,_#f8fafc_0%,_#eef2ff_100%)] px-4 py-6 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="mb-6 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50"
        >
          <FiArrowLeft /> Back
        </button>

        <div className="rounded-[2rem] border border-slate-200 bg-white/95 p-6 shadow-[0_24px_70px_rgba(15,23,42,0.08)] backdrop-blur">
          <div className="flex flex-col gap-4 border-b border-slate-100 pb-5 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Track your package</p>
              <h1 className="mt-2 text-3xl font-black tracking-tight text-slate-950">Track Order</h1>
              <p className="mt-2 max-w-2xl text-sm text-slate-600">Check live status, shipment milestones, delivery details, and order history using your order ID.</p>
            </div>
            <button
              type="button"
              onClick={() => navigate("/my-orders")}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              My Orders
            </button>
          </div>

          <div className="mt-6 grid gap-4 rounded-3xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-[1fr_auto] md:items-end">
            <div>
              <label className="text-sm font-semibold uppercase tracking-[0.18em] text-slate-500">Order ID</label>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                <input
                  value={orderId}
                  onChange={(event) => setOrderId(event.target.value)}
                  placeholder="Enter your order ID"
                  className="h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none transition focus:border-slate-400"
                />
                <button
                  type="button"
                  onClick={() => handleSearch()}
                  disabled={loading}
                  className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-slate-950 px-5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? <FiRefreshCw className="animate-spin" /> : <FiSearch />}
                  {loading ? "Tracking..." : "Track"}
                </button>
              </div>
            </div>
            <div className="text-sm text-slate-500">Use the order ID shown on your checkout confirmation or My Orders page.</div>
          </div>

          {error ? <p className="mt-4 text-sm font-medium text-rose-600">{error}</p> : null}

          {order ? (
            <div className="mt-6 grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
              <section className="space-y-4 rounded-[1.75rem] border border-slate-200 bg-white p-5">
                <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Order summary</p>
                    <h2 className="mt-1 text-2xl font-black text-slate-950">{order.orderId}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={copyId}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                  >
                    <FiCopy /> {copied ? "Copied" : "Copy ID"}
                  </button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  <InfoCard icon={<FiPackage />} label="Tracking status" value={order.trackingStatus || order.orderStatus || "Placed"} />
                  <InfoCard icon={<FiTruck />} label="Shipping provider" value={order.shippingProvider || "Not assigned"} />
                  <InfoCard icon={<FiClock />} label="Expected delivery" value={formatDate(order.expectedDeliveryDate)} />
                  <InfoCard icon={<FiMapPin />} label="Tracking number" value={order.trackingNumber || "Not assigned"} />
                  <InfoCard icon={<FiPackage />} label="Payment status" value={order.paymentStatus || "Pending"} />
                  <InfoCard icon={<FiClock />} label="Delivered" value={formatDate(order.deliveredDate)} />
                </div>

                {order.trackingUrl ? (
                  <a
                    href={order.trackingUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
                  >
                    Open carrier tracking
                  </a>
                ) : null}
              </section>

              <section className="rounded-[1.75rem] border border-slate-200 bg-white p-5">
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Shipment timeline</p>
                <div className="mt-4 space-y-3">
                  {timeline.map((step) => (
                    <StepPill
                      key={step.status}
                      active={step.done}
                      label={step.status}
                      time={step.entry?.updatedAt}
                      user={step.entry?.updatedBy}
                    />
                  ))}
                </div>
              </section>
            </div>
          ) : (
            <div className="mt-6 rounded-[1.75rem] border border-dashed border-slate-300 bg-slate-50 p-10 text-center text-sm text-slate-500">
              Search for an order ID to see its tracking details.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function InfoCard({ icon, label, value }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
      <div className="flex items-center gap-2 text-slate-500">
        <span className="text-lg">{icon}</span>
        <span className="text-xs font-semibold uppercase tracking-[0.16em]">{label}</span>
      </div>
      <p className="mt-3 text-sm font-bold text-slate-950">{value || "—"}</p>
    </div>
  );
}
