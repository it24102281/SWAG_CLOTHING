import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FiAlertCircle,
  FiCheck,
  FiEdit,
  FiImage,
  FiPlus,
  FiRefreshCw,
  FiSearch,
  FiShield,
  FiTrash2,
  FiX,
} from "react-icons/fi";
import { axiosInstance as axios } from "../../context/AuthContext";

const OFFER_TYPES = [
  { value: "SPECIFIC", label: "Specific Product" },
  { value: "ALL", label: "All Items" },
  { value: "BUY_X_GET_Y", label: "Buy X Get Y" },
  { value: "THRESHOLD", label: "Threshold" },
];

const DISCOUNT_TYPES = [
  { value: "PERCENTAGE", label: "Percentage (%)" },
  { value: "FLAT", label: "Fixed Amount (Rs.)" },
];

const formatCurrency = (value) =>
  new Intl.NumberFormat("en-LK", {
    style: "currency",
    currency: "LKR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0));

const calculateDiscountedPrice = (price, discountType, discountValue) => {
  const original = Number(price || 0);
  const value = Math.max(Number(discountValue || 0), 0);
  if (String(discountType || "").toUpperCase() === "FLAT") {
    return Math.max(original - value, 0);
  }
  return Math.max(original - (original * value) / 100, 0);
};

const formatDateInputLocal = (date = new Date()) => {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const getStockMeta = (value) => {
  const qty = Math.max(Number(value || 0), 0);
  if (qty <= 0) {
    return {
      label: "Out of Stock",
      value: qty,
      className: "border-rose-200 bg-rose-50 text-rose-700",
    };
  }
  if (qty <= 5) {
    return {
      label: "Low Stock",
      value: qty,
      className: "border-amber-200 bg-amber-50 text-amber-700",
    };
  }
  return {
    label: "In Stock",
    value: qty,
    className: "border-emerald-200 bg-emerald-50 text-emerald-700",
  };
};

const parseDateInput = (value) => {
  if (!value) return null;
  const parsed = new Date(`${value}T00:00:00`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const countWords = (value = "") => {
  const words = String(value).trim().match(/\S+/g);
  return words ? words.length : 0;
};

const limitWords = (value = "", maxWords = 300) => {
  const tokens = String(value).trim().match(/\S+/g);
  if (!tokens || tokens.length <= maxWords) {
    return value;
  }
  return tokens.slice(0, maxWords).join(" ");
};

const API_ORIGIN = (() => {
  try {
    return new URL(axios.defaults.baseURL || "", window.location.origin).origin;
  } catch (error) {
    return window.location.origin;
  }
})();

const resolveProductImage = (rawImage) => {
  const value = String(rawImage || "").trim();
  if (!value) return "";
  if (/^(data:|blob:)/i.test(value)) return value;

  if (/^https?:\/\//i.test(value)) {
    try {
      const parsed = new URL(value);
      if (parsed.pathname.startsWith("/uploads/")) {
        return `${API_ORIGIN}${parsed.pathname}`;
      }
      return value;
    } catch (error) {
      return value;
    }
  }

  const normalized = value.startsWith("/") ? value : `/${value}`;

  if (/^\/[^/]+\.(jpg|jpeg|png|webp|gif)$/i.test(normalized)) {
    return `${API_ORIGIN}/uploads/products${normalized}`;
  }

  if (normalized.startsWith("/uploads/")) {
    return `${API_ORIGIN}${normalized}`;
  }

  return `${API_ORIGIN}${normalized}`;
};

const getOfferDisplayStatus = (offer) => {
  const start = parseDateInput(String(offer.startDate || "").slice(0, 10));
  const end = parseDateInput(String(offer.endDate || "").slice(0, 10));
  const now = new Date();

  if (!offer.isActive) {
    return { label: "Inactive", className: "bg-slate-100 text-slate-600" };
  }
  if (start && now < start) {
    return { label: "Scheduled", className: "bg-indigo-50 text-indigo-700" };
  }
  if (end && now > new Date(`${formatDateInputLocal(end)}T23:59:59`)) {
    return { label: "Expired", className: "bg-rose-50 text-rose-700" };
  }
  return { label: "Active", className: "bg-emerald-50 text-emerald-700" };
};

const normalizeSelectedProduct = (product) => ({
  ...product,
  _id: product._id || product.productId,
  productId: product.productId || product._id,
  price: Number(product.price || 0),
  stock: Number(product.stock || 0),
  isActive: product.isActive !== false,
  sku: product.sku || "",
  image: resolveProductImage(product.image || product.imageUrl || product.productImage || ""),
});

const normalizeOffer = (offer) => ({
  ...offer,
  name: offer.name || offer.title || "",
  title: offer.title || offer.name || "",
  description: offer.description || "",
  discountType: String(offer.discountType || "PERCENTAGE").toUpperCase() === "FIXED" ? "FLAT" : String(offer.discountType || "PERCENTAGE").toUpperCase(),
  discountValue: offer.discountValue ?? "",
  startDate: offer.startDate ? String(offer.startDate).slice(0, 10) : "",
  endDate: offer.endDate ? String(offer.endDate).slice(0, 10) : "",
  offerType: offer.offerType || offer.type || "SPECIFIC",
  type: offer.offerType || offer.type || "SPECIFIC",
  isActive: offer.isActive !== undefined ? offer.isActive : offer.active !== undefined ? offer.active : true,
  thresholdAmount: offer.thresholdAmount || "",
  buyXQuantity: offer.buyXQuantity || offer.buyQuantity || "",
  getYQuantity: offer.getYQuantity || offer.getQuantity || "",
});

export default function OffersAdminSection() {
  const [offers, setOffers] = useState([]);
  const [loadingOffers, setLoadingOffers] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(true);
  const [editingId, setEditingId] = useState(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [searchMessage, setSearchMessage] = useState("");

  const [selectedProducts, setSelectedProducts] = useState([]);
  const [validationMessage, setValidationMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [transferMessage, setTransferMessage] = useState("");
  const [dateErrors, setDateErrors] = useState({ startDate: "", endDate: "" });
  const [brokenImages, setBrokenImages] = useState({});

  const [form, setForm] = useState({
    name: "",
    description: "",
    offerType: "SPECIFIC",
    discountType: "PERCENTAGE",
    discountValue: "",
    thresholdAmount: "",
    buyXQuantity: "",
    getYQuantity: "",
    startDate: formatDateInputLocal(new Date()),
    endDate: formatDateInputLocal(new Date()),
    isActive: true,
  });

  const fetchOffers = async () => {
    setLoadingOffers(true);
    try {
      const response = await axios.get("/admin/offers");
      const payload = response?.data?.offers || response?.data?.data;
      const items = Array.isArray(payload) ? payload : [];
      setOffers(items.map(normalizeOffer));
    } catch (error) {
      console.error("Error fetching offers:", error);
      setOffers([]);
    } finally {
      setLoadingOffers(false);
    }
  };

  const runSearch = useCallback(async (query = searchQuery) => {
    const trimmed = String(query || "").trim();

    setSearching(true);
    setSearchMessage("");
    try {
      const response = await axios.get("/admin/offers/products/search", {
        params: trimmed ? { q: trimmed } : {},
      });
      const results = Array.isArray(response?.data?.data) ? response.data.data : [];
      setSearchResults(results.map(normalizeSelectedProduct));
      if (results.length === 0) {
        setSearchMessage(trimmed ? "No matching products found." : "No inventory items available.");
      }
    } catch (error) {
      console.error("Error searching products:", error);
      setSearchResults([]);
      setSearchMessage("Failed to load inventory items.");
    } finally {
      setSearching(false);
    }
  }, [searchQuery]);

  useEffect(() => {
    fetchOffers();
    runSearch("");
  }, [runSearch]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (searchQuery.trim()) {
        runSearch(searchQuery);
      } else {
        runSearch("");
      }
    }, 350);

    return () => window.clearTimeout(timer);
  }, [searchQuery, runSearch]);

  const discountedPreview = useMemo(() => {
    return selectedProducts.map((product) => ({
      ...product,
      discountedPrice: calculateDiscountedPrice(product.price, form.discountType, form.discountValue),
    }));
  }, [selectedProducts, form.discountType, form.discountValue]);

  const selectedProductIds = useMemo(() => new Set(selectedProducts.map((product) => String(product._id))), [selectedProducts]);

  const availableProducts = useMemo(
    () => searchResults.filter((product) => !selectedProductIds.has(String(product._id))),
    [searchResults, selectedProductIds]
  );

  const todayInput = useMemo(() => formatDateInputLocal(new Date()), []);

  const validateDateRange = useCallback(
    (startDate, endDate) => {
      const today = parseDateInput(todayInput);
      const start = parseDateInput(startDate);
      const end = parseDateInput(endDate);
      const nextErrors = { startDate: "", endDate: "" };

      if (!startDate) {
        nextErrors.startDate = "Start date is required";
      } else if (!start || start < today) {
        nextErrors.startDate = "Past dates are not allowed";
      }

      if (!endDate) {
        nextErrors.endDate = "End date is required";
      } else if (!end || end < today) {
        nextErrors.endDate = "Past dates are not allowed";
      }

      if (!nextErrors.startDate && !nextErrors.endDate && start && end && end < start) {
        nextErrors.endDate = "End date cannot be earlier than start date";
      }

      return nextErrors;
    },
    [todayInput]
  );

  useEffect(() => {
    setDateErrors(validateDateRange(form.startDate, form.endDate));
  }, [form.startDate, form.endDate, validateDateRange]);

  const addProduct = (product) => {
    setSelectedProducts((prev) => {
      if (prev.some((item) => String(item._id) === String(product._id))) {
        return prev;
      }
      setTransferMessage("Product added to selected list.");
      window.setTimeout(() => setTransferMessage(""), 1500);
      return [...prev, normalizeSelectedProduct(product)];
    });
  };

  const removeProduct = (productId) => {
    setSelectedProducts((prev) => prev.filter((item) => String(item._id) !== String(productId)));
    setTransferMessage("Product removed from selected list.");
    window.setTimeout(() => setTransferMessage(""), 1500);
  };

  const markImageBroken = (id) => {
    const key = String(id || "");
    if (!key) return;
    setBrokenImages((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  };

  const resetForm = () => {
    setForm({
      name: "",
      description: "",
      offerType: "SPECIFIC",
      discountType: "PERCENTAGE",
      discountValue: "",
      thresholdAmount: "",
      buyXQuantity: "",
      getYQuantity: "",
      startDate: formatDateInputLocal(new Date()),
      endDate: formatDateInputLocal(new Date()),
      isActive: true,
    });
    setSelectedProducts([]);
    setEditingId(null);
    setValidationMessage("");
    setTransferMessage("");
    setDateErrors({ startDate: "", endDate: "" });
    setSearchQuery("");
    runSearch("");
  };

  const handleEdit = async (offer) => {
    try {
      const response = await axios.get(`/admin/offers/${offer._id}`);
      const details = response?.data?.data || offer;
      const linked = details.linkedProducts || details.targetProductIds || [];

      setForm(normalizeOffer(details));
      setSelectedProducts(linked.map((product) => normalizeSelectedProduct(product)));
      setEditingId(offer._id);
      setShowForm(true);
      setValidationMessage("");
      setDateErrors({ startDate: "", endDate: "" });
    } catch (error) {
      console.error("Error loading offer details:", error);
      const fallback = normalizeOffer(offer);
      setForm(fallback);
      setSelectedProducts((offer.linkedProducts || offer.targetProductIds || []).map((product) => normalizeSelectedProduct(product)));
      setEditingId(offer._id);
      setShowForm(true);
    }
  };

  const handleDelete = async (offerId) => {
    if (!window.confirm("Delete this offer?")) {
      return;
    }

    try {
      await axios.delete(`/admin/offers/${offerId}`);
      await fetchOffers();
      setValidationMessage("");
      setSuccessMessage("Offer deleted successfully.");
    } catch (error) {
      console.error("Error deleting offer:", error);
      setSuccessMessage("");
      setValidationMessage(error.response?.data?.message || error.response?.data?.error || "Error deleting offer");
    }
  };

  const validateBeforeSubmit = () => {
    if (!form.name.trim()) {
      return "Offer title is required.";
    }

    if (!form.offerType) {
      return "Offer type is required";
    }

    if (form.discountValue === "" || Number.isNaN(Number(form.discountValue))) {
      return "Discount value is required";
    }

    if (Number(form.discountValue) < 0) {
      return "Discount value cannot be negative";
    }

    if (countWords(form.description) > 300) {
      return "Description cannot exceed 300 words";
    }

    if (form.offerType === "SPECIFIC" && !selectedProducts.length) {
      return "Please select at least one product";
    }
    if (form.offerType === "THRESHOLD" && !(Number(form.thresholdAmount) > 0)) {
      return "Threshold amount is required for THRESHOLD offers.";
    }
    if (form.offerType === "BUY_X_GET_Y" && (!(Number(form.buyXQuantity) > 0) || !(Number(form.getYQuantity) > 0))) {
      return "Buy X and Get Y quantities are required for BUY_X_GET_Y offers.";
    }
    if (!form.startDate || !form.endDate) {
      return !form.startDate ? "Start date is required" : "End date is required";
    }

    const nextDateErrors = validateDateRange(form.startDate, form.endDate);
    setDateErrors(nextDateErrors);
    if (nextDateErrors.startDate) {
      return nextDateErrors.startDate;
    }
    if (nextDateErrors.endDate) {
      return nextDateErrors.endDate;
    }

    return "";
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const message = validateBeforeSubmit();
    if (message) {
      setValidationMessage(message);
      return;
    }

    setSaving(true);
    setValidationMessage("");
    setSuccessMessage("");

    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      isActive: Boolean(form.isActive),
      discountType: form.discountType,
      discountValue: Number(form.discountValue),
      startDate: form.startDate,
      endDate: form.endDate,
      offerType: form.offerType,
      linkedProducts: form.offerType === "SPECIFIC" ? selectedProducts.map((product) => product._id) : [],
      thresholdAmount: form.offerType === "THRESHOLD" ? Number(form.thresholdAmount) : 0,
      buyXQuantity: form.offerType === "BUY_X_GET_Y" ? Number(form.buyXQuantity) : 0,
      getYQuantity: form.offerType === "BUY_X_GET_Y" ? Number(form.getYQuantity) : 0,
    };

    try {
      if (editingId) {
        await axios.put(`/admin/offers/${editingId}`, payload);
      } else {
        await axios.post("/admin/offers", payload);
      }
      await fetchOffers();
      resetForm();
      setShowForm(false);
      setSuccessMessage(editingId ? "Offer updated successfully." : "Offer published successfully.");
    } catch (error) {
      console.error("Error saving offer:", error);
      setSuccessMessage("");
      setValidationMessage(error.response?.data?.message || error.response?.data?.error || "Error saving offer");
    } finally {
      setSaving(false);
    }
  };

  const canPublish = Boolean(
    form.name.trim() &&
    form.offerType &&
    form.discountValue !== "" &&
    !Number.isNaN(Number(form.discountValue)) &&
    form.startDate &&
    form.endDate &&
    !dateErrors.startDate &&
    !dateErrors.endDate &&
    (form.offerType !== "SPECIFIC" || selectedProducts.length > 0) &&
    (form.offerType !== "THRESHOLD" || Number(form.thresholdAmount) > 0) &&
    (form.offerType !== "BUY_X_GET_Y" || (Number(form.buyXQuantity) > 0 && Number(form.getYQuantity) > 0)) &&
    !saving
  );

  const descriptionWords = countWords(form.description);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-[1.75rem] border border-slate-200 bg-white p-6 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Offers Management</p>
          <h2 className="mt-1 text-2xl font-black text-slate-950">Create and link promotional offers</h2>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">
            Search inventory products by product ID, SKU, name, or category, then attach the selected products to an offer.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <button onClick={fetchOffers} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
            <FiRefreshCw /> Refresh
          </button>
          <button
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800"
          >
            <FiPlus /> New Offer
          </button>
        </div>
      </div>

      {showForm ? (
        <div
          className="fixed inset-0 z-[1400] flex items-start justify-center overflow-y-auto bg-slate-950/60 p-4 backdrop-blur-[2px]"
          onClick={() => setShowForm(false)}
        >
          <div
            className="relative mt-6 w-full max-w-6xl rounded-[1.75rem] border border-slate-200 bg-white p-6 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-lg font-extrabold text-slate-950">
                {editingId ? "Edit Offer" : "Create New Offer"}
              </h3>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                className="inline-flex h-11 min-w-[5.5rem] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
                aria-label="Close offer form"
              >
                <FiX className="text-base" />
                <span>Exit</span>
              </button>
            </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            <Field label="Offer Name *">
              <input
                value={form.name}
                onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))}
                placeholder="e.g., Summer Drop"
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-slate-400"
              />
            </Field>

            <Field label="Offer Type">
              <select
                value={form.offerType}
                onChange={(event) => setForm((prev) => ({ ...prev, offerType: event.target.value }))}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-slate-400"
              >
                {OFFER_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>{type.label}</option>
                ))}
              </select>
            </Field>

            <Field label="Active Status">
              <button
                type="button"
                onClick={() => setForm((prev) => ({ ...prev, isActive: !prev.isActive }))}
                className={`inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition ${form.isActive ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" : "bg-slate-100 text-slate-700 ring-1 ring-slate-300"}`}
              >
                <FiShield /> {form.isActive ? "Active" : "Inactive"}
              </button>
            </Field>

            <Field label="Discount Type *">
              <select
                value={form.discountType}
                onChange={(event) => setForm((prev) => ({ ...prev, discountType: event.target.value }))}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-slate-400"
              >
                {DISCOUNT_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>{type.label}</option>
                ))}
              </select>
            </Field>

            <Field label="Discount Value *">
              <input
                type="number"
                value={form.discountValue}
                min="0"
                step="0.01"
                onChange={(event) => {
                  const nextValue = event.target.value;
                  if (nextValue === "") {
                    setForm((prev) => ({ ...prev, discountValue: "" }));
                    return;
                  }
                  setForm((prev) => ({ ...prev, discountValue: `${Math.max(Number(nextValue), 0)}` }));
                }}
                placeholder={form.discountType === "FLAT" ? "500" : "20"}
                className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-slate-400"
              />
            </Field>

            {form.offerType === "THRESHOLD" ? (
              <Field label="Threshold Amount *">
                <input
                  type="number"
                  value={form.thresholdAmount}
                  onChange={(event) => setForm((prev) => ({ ...prev, thresholdAmount: event.target.value }))}
                  placeholder="5000"
                  className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-slate-400"
                />
              </Field>
            ) : null}

            {form.offerType === "BUY_X_GET_Y" ? (
              <>
                <Field label="Buy X Quantity *">
                  <input
                    type="number"
                    value={form.buyXQuantity}
                    onChange={(event) => setForm((prev) => ({ ...prev, buyXQuantity: event.target.value }))}
                    placeholder="2"
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-slate-400"
                  />
                </Field>
                <Field label="Get Y Quantity *">
                  <input
                    type="number"
                    value={form.getYQuantity}
                    onChange={(event) => setForm((prev) => ({ ...prev, getYQuantity: event.target.value }))}
                    placeholder="1"
                    className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-slate-400"
                  />
                </Field>
              </>
            ) : null}

            <Field label="Start Date *">
              <div>
                <input
                  type="date"
                  value={form.startDate}
                  min={todayInput}
                  onChange={(event) => setForm((prev) => ({ ...prev, startDate: event.target.value }))}
                  className={`w-full rounded-xl border bg-white px-4 py-3 text-sm font-medium text-slate-700 outline-none transition focus:border-slate-400 ${dateErrors.startDate ? "border-rose-300 ring-1 ring-rose-200" : "border-slate-200"}`}
                />
                {dateErrors.startDate ? <p className="mt-2 text-xs font-semibold text-rose-600">{dateErrors.startDate}</p> : null}
              </div>
            </Field>

            <Field label="End Date *">
              <div>
                <input
                  type="date"
                  value={form.endDate}
                  min={form.startDate || todayInput}
                  onChange={(event) => setForm((prev) => ({ ...prev, endDate: event.target.value }))}
                  className={`w-full rounded-xl border bg-white px-4 py-3 text-sm font-medium text-slate-700 outline-none transition focus:border-slate-400 ${dateErrors.endDate ? "border-rose-300 ring-1 ring-rose-200" : "border-slate-200"}`}
                />
                {dateErrors.endDate ? <p className="mt-2 text-xs font-semibold text-rose-600">{dateErrors.endDate}</p> : null}
              </div>
            </Field>
          </div>

          <Field label="Description">
            <textarea
              value={form.description}
              onChange={(event) => {
                const limited = limitWords(event.target.value, 300);
                setForm((prev) => ({ ...prev, description: limited }));
              }}
              placeholder="Describe the offer..."
              rows={4}
              className="w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none transition focus:border-slate-400"
            />
            <p className="text-xs font-medium text-slate-500">
              {descriptionWords}/300 words
            </p>
          </Field>

          {form.offerType === "SPECIFIC" ? (
          <div className="rounded-[1.5rem] border border-slate-200 bg-slate-50 p-5">
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-950">Offer Product Pick List</h3>
                <p className="text-sm text-slate-600">Select products from inventory and move them to the offer list.</p>
              </div>
              <div className="flex gap-4 text-sm font-semibold text-slate-500">
                <span>Available: {availableProducts.length}</span>
                <span>Selected: {selectedProducts.length}</span>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-3">
              <FiSearch className="text-slate-500" />
              <input
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search by Product ID, product name, or category"
                className="w-full bg-transparent text-sm outline-none"
              />
            </div>

            <div className="mt-5 grid gap-4 xl:grid-cols-2">
              <div className="rounded-3xl border border-slate-200 bg-white p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="text-[0.82rem] font-semibold uppercase tracking-[0.14em] text-slate-600">Available Inventory Items</h4>
                  {searching ? <span className="text-xs font-semibold text-slate-500">Loading...</span> : null}
                </div>

                {searchMessage ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-600">{searchMessage}</div>
                ) : availableProducts.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-600">No inventory items available.</div>
                ) : (
                  <div className="max-h-[520px] space-y-3 overflow-y-auto pr-1">
                    {availableProducts.map((product) => {
                      const stockMeta = getStockMeta(product.stock);
                      return (
                        <div
                          key={product._id}
                          className="w-full rounded-2xl border border-[#E5E7EB] bg-white p-3 text-left shadow-sm transition duration-200 ease-out hover:border-slate-300 hover:shadow"
                        >
                          <div className="flex items-center gap-3">
                            <div className="h-14 w-14 overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200">
                              {product.image && !brokenImages[String(product._id)] ? (
                                <img
                                  src={product.image}
                                  alt={product.name}
                                  className="h-full w-full object-cover"
                                  onError={() => markImageBroken(product._id)}
                                />
                              ) : (
                                <div className="grid h-full w-full place-items-center text-slate-400"><FiImage /></div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[0.97rem] font-semibold text-[#1E293B]">{product.name}</p>
                              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-[#64748B]">
                                <p><span className="font-semibold text-slate-700">ID:</span> {product.productId || product._id}</p>
                                <p><span className="font-semibold text-slate-700">Category:</span> {product.category || "—"}</p>
                              </div>
                              <p className="mt-2 text-[1rem] font-bold text-[#1E293B]">{formatCurrency(product.price)}</p>
                            </div>
                            <div className="ml-2 flex shrink-0 flex-col items-end justify-center gap-2">
                              <span className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold ${stockMeta.className}`}>
                                {stockMeta.label}: {stockMeta.value}
                              </span>
                              <button
                                type="button"
                                onClick={() => addProduct(product)}
                                className="inline-flex h-[35px] items-center justify-center gap-[5px] whitespace-nowrap rounded-[8px] bg-[#22C55E] px-[12px] text-[13px] font-semibold leading-none text-white shadow-[0_2px_8px_rgba(34,197,94,0.18)] transition duration-200 ease-out hover:bg-[#16A34A] hover:shadow-[0_4px_10px_rgba(22,163,74,0.2)]"
                              >
                                <FiPlus className="text-[14px]" />
                                <span>Add</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="rounded-3xl border border-slate-200 bg-white p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h4 className="text-sm font-bold uppercase tracking-[0.18em] text-slate-500">Selected Offer Products</h4>
                  <span className="text-xs font-semibold text-slate-500">{selectedProducts.length} selected</span>
                </div>

                {selectedProducts.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-sm text-slate-600">No products selected yet.</div>
                ) : (
                  <div className="max-h-[520px] space-y-3 overflow-y-auto pr-1">
                    {discountedPreview.map((product) => {
                      return (
                        <div
                          key={product._id}
                          className="w-full rounded-2xl border border-[#E5E7EB] bg-white p-3 text-left shadow-sm transition duration-200 ease-out hover:border-slate-300 hover:shadow"
                        >
                          <div className="flex items-center gap-3">
                            <div className="h-14 w-14 overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200">
                              {product.image && !brokenImages[String(product._id)] ? (
                                <img
                                  src={product.image}
                                  alt={product.name}
                                  className="h-full w-full object-cover"
                                  onError={() => markImageBroken(product._id)}
                                />
                              ) : (
                                <div className="grid h-full w-full place-items-center text-slate-400"><FiImage /></div>
                              )}
                            </div>
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-[0.97rem] font-semibold text-[#1E293B]">{product.name}</p>
                              <p className="text-xs font-medium text-[#64748B]">{product.productId || product._id}</p>
                              <div className="mt-2 flex items-center gap-2 text-sm">
                                <span className="text-[#64748B]">{formatCurrency(product.price)}</span>
                                <span className="font-semibold text-[#DC2626]">{formatCurrency(product.discountedPrice)}</span>
                              </div>
                            </div>
                            <div className="ml-2 flex shrink-0 items-center justify-end">
                              <button
                                type="button"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  removeProduct(product._id);
                                }}
                                className="inline-flex h-[35px] items-center justify-center gap-[5px] whitespace-nowrap rounded-[8px] border border-[#FCA5A5] bg-[#FEE2E2] px-[12px] text-[13px] font-semibold leading-none text-[#DC2626] transition duration-200 ease-out hover:bg-[#DC2626] hover:text-white"
                                title="Remove"
                              >
                                <FiTrash2 className="text-[14px]" />
                                <span>Remove</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {transferMessage ? (
              <div className="mt-3 flex justify-end">
                <p className="text-center text-xs font-semibold text-emerald-700">{transferMessage}</p>
              </div>
            ) : null}
          </div>
          ) : null}

          {validationMessage ? (
            <div className="flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              <FiAlertCircle className="mt-0.5 shrink-0" />
              <span>{validationMessage}</span>
            </div>
          ) : null}

          {successMessage ? (
            <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
              <FiCheck className="mt-0.5 shrink-0" />
              <span>{successMessage}</span>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={!canPublish}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-950 px-5 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <FiCheck /> {editingId ? "Update Offer" : "Publish Offer"}
            </button>
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <FiX /> Close
            </button>
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <FiTrash2 /> Clear Form
            </button>
          </div>
        </form>
          </div>
        </div>
      ) : null}

      <section className="rounded-[1.75rem] border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <h3 className="text-xl font-black text-slate-950">Offers ({offers.length})</h3>
            <p className="text-sm text-slate-500">Manage active and archived offers.</p>
          </div>
        </div>

        {loadingOffers ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="h-40 animate-pulse rounded-2xl bg-slate-100" />
            ))}
          </div>
        ) : offers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
            No offers created yet. Create one to get started.
          </div>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {offers.map((offer) => {
              const linkedProducts = offer.linkedProducts || offer.targetProductIds || [];
              const status = getOfferDisplayStatus(offer);
              return (
                <article key={offer._id} className="rounded-3xl border border-slate-700 bg-slate-900 p-5 transition hover:bg-slate-800 hover:shadow-[0_10px_24px_rgba(0,0,0,0.35)]">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="text-lg font-bold text-slate-100">{offer.name || offer.title}</h4>
                        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}>
                          {status.label}
                        </span>
                      </div>
                      <p className="mt-2 text-sm text-slate-300">{offer.description || "No description provided."}</p>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => handleEdit(offer)} className="rounded-xl border border-slate-700 bg-slate-800 p-2 text-slate-200 transition hover:bg-slate-700">
                        <FiEdit />
                      </button>
                      <button type="button" onClick={() => handleDelete(offer._id)} className="rounded-xl border border-slate-700 bg-slate-800 p-2 text-slate-200 transition hover:bg-rose-900/30 hover:text-rose-300">
                        <FiTrash2 />
                      </button>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 text-sm text-slate-300 sm:grid-cols-2">
                    <div><span className="font-semibold text-slate-100">Type:</span> {String(offer.offerType || offer.type || "").replace(/_/g, " ")}</div>
                    <div><span className="font-semibold text-slate-100">Discount:</span> {String(offer.discountType || "").toUpperCase() === "FLAT" ? formatCurrency(offer.discountValue) : `${Number(offer.discountValue || 0)}%`}</div>
                    <div><span className="font-semibold text-slate-100">Start:</span> {offer.startDate ? String(offer.startDate).slice(0, 10) : "—"}</div>
                    <div><span className="font-semibold text-slate-100">End:</span> {offer.endDate ? String(offer.endDate).slice(0, 10) : "—"}</div>
                    <div className="sm:col-span-2"><span className="font-semibold text-slate-100">Linked products:</span> {linkedProducts.length}</div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-semibold text-slate-700">{label}</span>
      {children}
    </label>
  );
}
