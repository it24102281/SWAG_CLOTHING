// pages/InventoryPage.js
// MVC Layer: View (React) – Inventory Management Admin Page
// Uses useInventory hook (Model) for all data operations

import React, {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from "react";
import useInventory from "../hooks/useInventory";
import DragDropSelector from "../components/DragDropSelector";
import QRCodeModal from "../components/QRCodeModal";
import Cropper from "react-easy-crop";
import { axiosInstance as axios } from "../context/AuthContext";
import {
  FiPackage,
  FiPlus,
  FiEdit,
  FiTrash2,
  FiAlertTriangle,
  FiTrendingUp,
  FiSearch,
  FiCopy,
  FiDownload,
  FiX,
  FiUpload,
  FiShare2,
} from "react-icons/fi";
import jsPDF from "jspdf";
import "./InventoryPage.css";
import "../components/QRCodeModal.css";
import "./Orders.css";

// Available sizes
const SIZE_OPTIONS = ["XS", "S", "M", "L", "XL", "XXL"];

// Available genders (for drag-and-drop)
const GENDER_OPTIONS = [
  { id: "men", label: "Men" },
  { id: "women", label: "Women" },
  { id: "unisex", label: "Unisex" },
  { id: "kids", label: "Kids" },
];

// Available categories (for drag-and-drop) - MUST match backend enum in Cloth.js
const CATEGORY_OPTIONS = [
  { id: "tshirt", label: "T-shirt" },
  { id: "shirt", label: "Shirt" },
  { id: "dress", label: "Dress" },
  { id: "jacket", label: "Jacket" },
  { id: "pants", label: "Pants" },
  { id: "shorts", label: "Shorts" },
  { id: "skirt", label: "Skirt" },
  { id: "hoodie", label: "Hoodie" },
  { id: "sweater", label: "Sweater" },
  { id: "accessories", label: "Accessories" },
  { id: "activewear", label: "Activewear" },
  { id: "casual", label: "Casual" },
  { id: "formal", label: "Formal" },
  { id: "others", label: "Others" },
];

const PRODUCT_CATEGORY_OPTIONS = CATEGORY_OPTIONS.map((item) => item.label);

const getCategoryOptions = (currentValue = "") =>
  Array.from(
    new Set([currentValue, ...PRODUCT_CATEGORY_OPTIONS].filter(Boolean)),
  );

const defaultForm = {
  name: "",
  price: "",
  category: "",
  brand: "SWAG",
  sizes: [],
  genders: [],
  categories: [],
  description: "",
  image: "",
  stock: 0,
  imageUrl: "",
  imagePath: "",
  imageMode: "original",
  imagePreset: "1200x1500",
  isFeatured: false,
  isBestSeller: false,
};

const CROP_PRESETS = {
  "1000x1000": {
    label: "Square (1000x1000)",
    width: 1000,
    height: 1000,
    aspect: 1,
  },
  "1200x1500": {
    label: "Portrait (1200x1500)",
    width: 1200,
    height: 1500,
    aspect: 4 / 5,
  },
  "1200x900": {
    label: "Landscape (1200x900)",
    width: 1200,
    height: 900,
    aspect: 4 / 3,
  },
  "600x750": {
    label: "Thumbnail (600x750)",
    width: 600,
    height: 750,
    aspect: 4 / 5,
  },
};

const IMAGE_PREVIEW_STYLE = {
  width: "100%",
  maxHeight: "220px",
  objectFit: "cover",
  objectPosition: "center",
  borderRadius: "14px",
  border: "1px solid #e5e7eb",
  background: "#f9fafb",
};

const MAX_IMAGE_SIZE_BYTES = 2 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);
const SAFE_MAX_PRICE = 1000000;
const VALID_GENDER_LABELS = new Set(GENDER_OPTIONS.map((item) => item.label));
const VALID_CATEGORY_LABELS = new Set(CATEGORY_OPTIONS.map((item) => item.label));
const VALID_SIZE_LABELS = new Set(SIZE_OPTIONS);

const stripUnsafeTags = (value = "") => String(value).replace(/<[^>]*>/g, "");
const normalizeSpace = (value = "") => stripUnsafeTags(value).replace(/\s+/g, " ").trim();
const toWords = (value = "") =>
  normalizeSpace(value)
    .split(/\s+/)
    .filter(Boolean);

const hasMeaningfulText = (value = "") => /[A-Za-z]/.test(value);
const hasOnlySymbols = (value = "") => !/[A-Za-z0-9]/.test(value);

const hasSpamRepetition = (text = "") => {
  const words = toWords(text).map((word) => word.toLowerCase());
  if (!words.length) {
    return false;
  }

  let repeatedCount = 1;
  for (let index = 1; index < words.length; index += 1) {
    if (words[index] === words[index - 1]) {
      repeatedCount += 1;
      if (repeatedCount >= 4) {
        return true;
      }
    } else {
      repeatedCount = 1;
    }
  }

  return false;
};

const hasHtmlOrScript = (value = "") => /<[^>]*>|javascript:|on\w+\s*=|<\s*script/i.test(String(value));

const normalizeBrand = (brand = "") => normalizeSpace(brand);
const normalizeName = (name = "") => normalizeSpace(name);
const isDressCategory = (category = "") => normalizeSpace(category).toLowerCase() === "dress";

const validateProductForm = ({ formData, products, fileToUpload }) => {
  const errors = {};

  const name = normalizeName(formData.name);
  const category = normalizeSpace(formData.category);
  const brand = normalizeBrand(formData.brand);
  const descriptionRaw = String(formData.description || "");
  const description = stripUnsafeTags(descriptionRaw).trim();
  const descriptionWords = toWords(description);
  const sizes = Array.from(new Set((Array.isArray(formData.sizes) ? formData.sizes : []).filter(Boolean)));
  const genders = Array.from(new Set((Array.isArray(formData.genders) ? formData.genders : []).filter(Boolean)));
  const categories = Array.from(new Set((Array.isArray(formData.categories) ? formData.categories : []).filter(Boolean)));
  const requiresSizeSelection = isDressCategory(category);

  const stockRaw = String(formData.stock ?? "").trim();
  const priceRaw = String(formData.price ?? "").trim();

  if (!name) {
    errors.name = "Product name is required";
  } else if (name.length < 3) {
    errors.name = "Product name must be at least 3 characters";
  } else if (name.length > 30) {
    errors.name = "Product name cannot exceed 30 characters";
  } else if (!/[A-Za-z]/.test(name) || /^\d+$/.test(name) || hasOnlySymbols(name)) {
    errors.name = "Product name must contain meaningful letters";
  }

  if (!priceRaw) {
    errors.price = "Price is required";
  } else if (!/^\d+(\.\d{1,2})?$/.test(priceRaw)) {
    errors.price = "Enter a valid price";
  } else {
    const price = Number(priceRaw);
    if (!Number.isFinite(price) || price <= 0) {
      errors.price = "Price must be greater than 0";
    } else if (price > SAFE_MAX_PRICE) {
      errors.price = `Price cannot exceed ${SAFE_MAX_PRICE}`;
    }
  }

  if (!category || !VALID_CATEGORY_LABELS.has(category)) {
    errors.category = "Category is required";
  }

  if (brand) {
    if (brand.length < 2 || brand.length > 50 || hasOnlySymbols(brand)) {
      errors.brand = "Enter a valid brand name";
    }
  }

  if (stockRaw === "") {
    errors.stock = "Stock quantity is required";
  } else if (!/^\d+$/.test(stockRaw)) {
    errors.stock = "Stock quantity must be a whole number";
  } else if (Number(stockRaw) < 0) {
    errors.stock = "Stock quantity must be 0 or more";
  }

  if (!genders.length || genders.some((value) => !VALID_GENDER_LABELS.has(value))) {
    errors.genders = "Please select available item gender";
  }

  if (!categories.length || categories.some((value) => !VALID_CATEGORY_LABELS.has(value))) {
    errors.categories = "Please select at least one category";
  }

  if (requiresSizeSelection && (!sizes.length || sizes.some((value) => !VALID_SIZE_LABELS.has(value)))) {
    errors.sizes = "Please select at least one size for Dress";
  } else if (!requiresSizeSelection && sizes.length && sizes.some((value) => !VALID_SIZE_LABELS.has(value))) {
    errors.sizes = "Please select valid sizes";
  }

  if (!description) {
    errors.description = "Description is required";
  } else if (description.length < 20) {
    errors.description = "Description must be at least 20 characters";
  } else if (descriptionWords.length > 300) {
    errors.description = "Description cannot exceed 300 words";
  } else if (!hasMeaningfulText(description) || hasSpamRepetition(description)) {
    errors.description = "Please enter a meaningful description";
  } else if (hasHtmlOrScript(descriptionRaw)) {
    errors.description = "Please enter a meaningful description";
  }

  if (!fileToUpload && !formData.image) {
    errors.image = "Product image is required";
  }

  if (fileToUpload) {
    if (!ALLOWED_IMAGE_TYPES.has(fileToUpload.type)) {
      errors.image = "Only JPG, JPEG, PNG, and WEBP files are allowed";
    } else if (fileToUpload.size > MAX_IMAGE_SIZE_BYTES) {
      errors.image = "Image size must be less than 2MB";
    }
  }

  const normalizedBrandValue = brand.toLowerCase();
  const similarProduct = (Array.isArray(products) ? products : []).find((product) => {
    const sameName = normalizeName(product.name).toLowerCase() === name.toLowerCase();
    const sameCategory = normalizeSpace(product.category).toLowerCase() === category.toLowerCase();
    const sameBrand = normalizeBrand(product.brand || "").toLowerCase() === normalizedBrandValue;
    const existingSizes = Array.from(new Set((Array.isArray(product.sizes) ? product.sizes : []).filter(Boolean)));
    const sizeOverlap = !sizes.length || !existingSizes.length || sizes.some((size) => existingSizes.includes(size));
    return sameName && sameCategory && sameBrand && sizeOverlap;
  });

  if (similarProduct) {
    errors.name = "A similar product already exists";
  }

  return {
    errors,
    normalized: {
      ...formData,
      name,
      category,
      brand,
      description,
      sizes,
      genders,
      categories,
      price: Number(priceRaw || 0),
      stock: Number(stockRaw || 0),
      quantity: Number(stockRaw || 0),
      isFeatured: Boolean(formData.isFeatured),
      isBestSeller: Boolean(formData.isBestSeller),
    },
  };
};

const CustomUploadButton = ({ label, onClick, hint, icon: Icon }) => (
  <div className="upload-control">
    <button type="button" className="upload-button" onClick={onClick}>
      {Icon ? <Icon /> : null}
      <span>{label}</span>
    </button>
    {hint ? <span className="upload-control__hint">{hint}</span> : null}
  </div>
);

const buildEditPayload = (draft, imageFile) => {
  const payload = new FormData();
  payload.append("name", draft.name || "");
  payload.append("category", draft.category || "");
  payload.append("price", String(draft.price ?? ""));
  payload.append("stock", String(draft.stock ?? 0));
  payload.append(
    "sizes",
    JSON.stringify(Array.isArray(draft.sizes) ? draft.sizes : []),
  );
  payload.append("isFeatured", String(Boolean(draft.isFeatured)));
  payload.append("isBestSeller", String(Boolean(draft.isBestSeller)));
  payload.append("description", draft.description || "");
  payload.append("imageMode", draft.imageMode || "original");
  payload.append("imagePreset", draft.imagePreset || "original");

  if (imageFile) {
    payload.append("image", imageFile);
  }

  return payload;
};

function EditProductModal({
  open,
  product,
  onClose,
  onSave,
  saving,
  lowStockThreshold,
}) {
  const [draft, setDraft] = useState({
    name: "",
    category: "",
    price: "",
    stock: 0,
    sizes: [],
    isFeatured: false,
    isBestSeller: false,
    description: "",
    imageMode: "original",
    imagePreset: "1200x1500",
  });
  const [imagePreview, setImagePreview] = useState("");
  const [originalImageFile, setOriginalImageFile] = useState(null);
  const [croppedImageFile, setCroppedImageFile] = useState(null);
  const [rawImageSrc, setRawImageSrc] = useState("");
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [status, setStatus] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!open || !product) return;

    setDraft({
      name: product.name || "",
      category: product.category || PRODUCT_CATEGORY_OPTIONS[0],
      price: product.price ?? "",
      stock: product.quantity ?? product.stock ?? 0,
      sizes: Array.isArray(product.sizes) ? product.sizes : [],
      isFeatured: Boolean(product.isFeatured),
      isBestSeller: Boolean(product.isBestSeller),
      description: product.description || "",
      imageMode: product.imageMode || "original",
      imagePreset: product.imagePreset || "1200x1500",
    });
    setImagePreview(product.imageUrl || product.image || "");
    setOriginalImageFile(null);
    setCroppedImageFile(null);
    setRawImageSrc("");
    setCropModalOpen(false);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPixels(null);
    setStatus(null);
  }, [open, product]);

  const handleCropComplete = useCallback((_, croppedPixels) => {
    setCroppedAreaPixels(croppedPixels);
  }, []);

  if (!open || !product) return null;

  const categoryOptions = getCategoryOptions(draft.category);
  const previewSrc = imagePreview || product.imageUrl || product.image || "";

  const createImage = (url) =>
    new Promise((resolve, reject) => {
      const image = new Image();
      image.addEventListener("load", () => resolve(image));
      image.addEventListener("error", (error) => reject(error));
      image.setAttribute("crossOrigin", "anonymous");
      image.src = url;
    });

  const getCroppedImageBlob = async (imageSrc, cropPixels, presetKey) => {
    const preset = CROP_PRESETS[presetKey] || CROP_PRESETS["1200x1500"];
    const image = await createImage(imageSrc);
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");

    canvas.width = preset.width;
    canvas.height = preset.height;
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(
      image,
      cropPixels.x,
      cropPixels.y,
      cropPixels.width,
      cropPixels.height,
      0,
      0,
      preset.width,
      preset.height,
    );

    return await new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.95);
    });
  };

  const handleSizesToggle = (size) => {
    setDraft((current) => ({
      ...current,
      sizes: current.sizes.includes(size)
        ? current.sizes.filter((item) => item !== size)
        : [...current.sizes, size],
    }));
  };

  const openFilePicker = () => {
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
      fileInputRef.current.click();
    }
  };

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.size > 10 * 1024 * 1024) {
      setStatus({
        type: "error",
        message: "Image file is too large. Please use a file under 10MB.",
      });
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setStatus(null);

    if (draft.imageMode === "cropped") {
      setOriginalImageFile(file);
      setCroppedImageFile(null);
      setRawImageSrc(previewUrl);
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setCropModalOpen(true);
      return;
    }

    setOriginalImageFile(file);
    setCroppedImageFile(null);
    setImagePreview(previewUrl);
  };

  const handleSaveCroppedImage = async () => {
    try {
      if (!rawImageSrc || !croppedAreaPixels) {
        setStatus({
          type: "error",
          message: "Please adjust the crop area first.",
        });
        return;
      }

      const blob = await getCroppedImageBlob(
        rawImageSrc,
        croppedAreaPixels,
        draft.imagePreset,
      );
      if (!blob) {
        setStatus({
          type: "error",
          message: "Unable to crop the selected image.",
        });
        return;
      }

      const file = new File([blob], `product-${Date.now()}.jpg`, {
        type: "image/jpeg",
      });
      const previewUrl = URL.createObjectURL(file);
      setCroppedImageFile(file);
      setImagePreview(previewUrl);
      setCropModalOpen(false);
      setRawImageSrc("");
      setStatus(null);
    } catch (error) {
      console.error("Crop error:", error);
      setStatus({ type: "error", message: "Failed to crop image." });
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setStatus(null);

    if (!draft.name.trim() || !String(draft.price).trim()) {
      setStatus({
        type: "error",
        message: "Product name and price are required.",
      });
      return;
    }

    const selectedImageFile =
      draft.imageMode === "cropped" ? croppedImageFile : originalImageFile;

    try {
      await onSave(buildEditPayload(draft, selectedImageFile));
    } catch (error) {
      const message =
        error.response?.data?.message ||
        error.message ||
        "Failed to update product.";
      setStatus({ type: "error", message });
    }
  };

  return (
    <div className="product-modal-overlay" onClick={onClose}>
      <div
        className="product-modal product-modal--edit"
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-product-title"
      >
        <div className="product-modal__header">
          <div>
            <p className="product-modal__eyebrow">Inventory</p>
            <h3 id="edit-product-title">Edit Product</h3>
          </div>
          <button
            type="button"
            className="product-modal__close"
            onClick={onClose}
            aria-label="Close edit modal"
          >
            <FiX />
          </button>
        </div>

        {status && (
          <div className={`product-modal__status ${status.type}`}>
            {status.message}
          </div>
        )}

        <form className="product-modal__body" onSubmit={handleSubmit}>
          <div className="product-modal__grid">
            <div>
              <label>Product Name *</label>
              <input
                value={draft.name}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
                placeholder="e.g. Classic White Tee"
                required
              />
            </div>
            <div>
              <label>Category *</label>
              <select
                value={draft.category}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    category: event.target.value,
                    sizes: isDressCategory(event.target.value) ? current.sizes : [],
                  }))
                }
                required
              >
                {categoryOptions.map((category) => (
                  <option key={category} value={category}>
                    {category}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label>Price (LKR) *</label>
              <input
                type="number"
                min="0"
                step="0.01"
                value={draft.price}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    price: event.target.value,
                  }))
                }
                placeholder="0.00"
                required
              />
            </div>
            <div>
              <label>Stock Quantity</label>
              <input
                type="number"
                min="0"
                value={draft.stock}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    stock: event.target.value,
                  }))
                }
              />
            </div>
            {isDressCategory(draft.category) ? (
              <div className="product-modal__full">
                <label>Available Sizes (Dress) *</label>
                <div className="size-checkboxes">
                  {SIZE_OPTIONS.map((size) => (
                    <span
                      key={size}
                      className={`size-cb ${draft.sizes.includes(size) ? "checked" : ""}`}
                      onClick={() => handleSizesToggle(size)}
                    >
                      {size}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="product-modal__full">
              <label>Labels</label>
              <div className="product-modal__labels">
                <label>
                  <input
                    type="checkbox"
                    checked={draft.isFeatured}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        isFeatured: event.target.checked,
                      }))
                    }
                  />
                  Featured
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={draft.isBestSeller}
                    onChange={(event) =>
                      setDraft((current) => ({
                        ...current,
                        isBestSeller: event.target.checked,
                      }))
                    }
                  />
                  Best Seller
                </label>
              </div>
            </div>
            <div className="product-modal__full">
              <label>Description</label>
              <textarea
                rows="4"
                value={draft.description}
                onChange={(event) =>
                  setDraft((current) => ({
                    ...current,
                    description: event.target.value,
                  }))
                }
                placeholder="Product description..."
              />
            </div>
            <div className="product-modal__full">
              <label>Product Image</label>

              {previewSrc ? (
                <img
                  src={previewSrc}
                  alt={draft.name || product.name || "Product preview"}
                  style={IMAGE_PREVIEW_STYLE}
                />
              ) : (
                <div className="product-modal__empty-image">
                  No image selected
                </div>
              )}

              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden-file-input"
              />
              <CustomUploadButton
                label={
                  draft.imageMode === "cropped"
                    ? "Choose Image to Crop"
                    : "Choose Replacement Image"
                }
                onClick={openFilePicker}
                hint="Upload a new file only if you want to replace the current image."
                icon={FiUpload}
              />

              {draft.imageMode === "cropped" &&
              rawImageSrc &&
              !croppedImageFile ? (
                <button
                  type="button"
                  className="btn-edit-inv product-modal__secondary-button"
                  onClick={() => setCropModalOpen(true)}
                >
                  Open Cropper
                </button>
              ) : null}

              <small className="product-modal__hint">
                {draft.imageMode === "cropped"
                  ? `Current crop preset: ${CROP_PRESETS[draft.imagePreset]?.label || "Portrait (1200x1500)"}`
                  : "Replacing with a new original image. The current image stays if no file is chosen."}
              </small>
              <div className="product-modal__meta">
                <span>Product ID: {product.productId || product._id}</span>
                <span>Stock: {draft.stock ?? 0}</span>
                <span>
                  Status:{" "}
                  {(draft.stock ?? 0) <= 0 || product.isOutOfStock
                    ? "Out of stock"
                    : (draft.stock ?? 0) <= lowStockThreshold
                      ? "Low stock"
                      : "In stock"}
                </span>
              </div>
            </div>
          </div>

          <div className="product-modal__footer">
            <button type="button" className="btn-cancel-inv" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary-inv" disabled={saving}>
              {saving ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>

        {cropModalOpen && (
          <div
            className="cropper-modal-overlay product-modal__crop-overlay"
            onClick={() => setCropModalOpen(false)}
          >
            <div
              className="cropper-modal-card product-modal__crop-card"
              onClick={(event) => event.stopPropagation()}
            >
              <h3>Crop Product Image</h3>
              <p>Adjust the crop to match the selected preset.</p>

              <div className="cropper-wrapper">
                <Cropper
                  image={rawImageSrc}
                  crop={crop}
                  zoom={zoom}
                  aspect={
                    (
                      CROP_PRESETS[draft.imagePreset] ||
                      CROP_PRESETS["1200x1500"]
                    ).aspect
                  }
                  onCropChange={setCrop}
                  onZoomChange={setZoom}
                  onCropComplete={handleCropComplete}
                  cropShape="rect"
                  objectFit="cover"
                  showGrid
                />
              </div>

              <div className="cropper-controls">
                <label htmlFor="editZoomRange">Zoom</label>
                <input
                  id="editZoomRange"
                  type="range"
                  min={1}
                  max={3.5}
                  step={0.1}
                  value={zoom}
                  onChange={(event) => setZoom(Number(event.target.value))}
                />
              </div>

              <div className="cropper-actions">
                <button
                  type="button"
                  className="btn-cancel-inv"
                  onClick={() => setCropModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn-primary-inv"
                  onClick={handleSaveCroppedImage}
                >
                  Save Cropped Image
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function InventoryPage() {
  // ── MODEL: all data + actions come from the hook ──
  const {
    products,
    loading,
    lowStockAlerts,
    lowStockCount,
    lowStockThreshold,
    topSellers,
    fetchProducts,
    createProduct,
    updateProduct,
    deleteProduct,
    fetchLowStockAlerts,
    fetchTopSellers,
  } = useInventory();

  const [formData, setFormData] = useState(defaultForm);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [saving, setSaving] = useState(false);
  const [pageMessage, setPageMessage] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeTab, setActiveTab] = useState("products"); // products | topSellers | alerts
  const [showLowStockModal, setShowLowStockModal] = useState(false);
  const [showQRModal, setShowQRModal] = useState(false);
  const [qrProductData, setQRProductData] = useState(null);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [rawImageSrc, setRawImageSrc] = useState("");
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [croppedImageFile, setCroppedImageFile] = useState(null);
  const [croppedPreview, setCroppedPreview] = useState("");
  const [originalImageFile, setOriginalImageFile] = useState(null);
  const [originalPreview, setOriginalPreview] = useState("");
  const [copyToast, setCopyToast] = useState("");
  const [formErrors, setFormErrors] = useState({});
  const addImageInputRef = useRef(null);
  const copyToastTimerRef = useRef(null);

  const addCategoryOptions = useMemo(
    () => getCategoryOptions(formData.category),
    [formData.category],
  );

  const selectedGenderIds = useMemo(
    () =>
      formData.genders.map((label) => {
        const gender = GENDER_OPTIONS.find((g) => g.label === label);
        return gender ? gender.id : String(label).toLowerCase();
      }),
    [formData.genders],
  );

  const selectedCategoryIds = useMemo(
    () =>
      formData.categories.map((label) => {
        const cat = CATEGORY_OPTIONS.find((c) => c.label === label);
        return cat ? cat.id : String(label).toLowerCase().replace(/\s+/g, "");
      }),
    [formData.categories],
  );

  const triggerAddImagePicker = () => {
    if (addImageInputRef.current) {
      addImageInputRef.current.value = "";
      addImageInputRef.current.click();
    }
  };

  const copyProductId = async (productId) => {
    if (!productId) return;

    try {
      await navigator.clipboard.writeText(productId);
      setCopyToast("Product ID copied successfully");
    } catch (error) {
      console.error("Failed to copy product ID", error);
      setCopyToast("Failed to copy product ID");
    }

    if (copyToastTimerRef.current) {
      window.clearTimeout(copyToastTimerRef.current);
    }
    copyToastTimerRef.current = window.setTimeout(() => setCopyToast(""), 1800);
  };

  useEffect(() => {
    fetchProducts();
    fetchLowStockAlerts();
    fetchTopSellers();
  }, [fetchProducts, fetchLowStockAlerts, fetchTopSellers]);

  useEffect(() => {
    return () => {
      if (copyToastTimerRef.current) {
        window.clearTimeout(copyToastTimerRef.current);
      }
    };
  }, []);

  // ── CONTROLLER: form/submit logic ──
  const createImage = (url) =>
    new Promise((resolve, reject) => {
      const image = new Image();
      image.addEventListener("load", () => resolve(image));
      image.addEventListener("error", (error) => reject(error));
      image.setAttribute("crossOrigin", "anonymous");
      image.src = url;
    });

  const getCroppedImageBlob = async (imageSrc, cropPixels, presetKey) => {
    const preset = CROP_PRESETS[presetKey] || CROP_PRESETS["1200x1500"];
    const image = await createImage(imageSrc);
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");

    canvas.width = preset.width;
    canvas.height = preset.height;
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";

    context.drawImage(
      image,
      cropPixels.x,
      cropPixels.y,
      cropPixels.width,
      cropPixels.height,
      0,
      0,
      preset.width,
      preset.height,
    );

    return await new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), "image/jpeg", 0.95);
    });
  };

  const handleChange = (e) => {
    if (e.target.name === "image") {
      const file = e.target.files[0];
      if (!file) return;

      if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
        setFormErrors((current) => ({
          ...current,
          image: "Only JPG, JPEG, PNG, and WEBP files are allowed",
        }));
        return;
      }

      if (file.size > MAX_IMAGE_SIZE_BYTES) {
        setFormErrors((current) => ({
          ...current,
          image: "Image size must be less than 2MB",
        }));
        return;
      }

      setFormErrors((current) => ({ ...current, image: "" }));

      const localPreview = URL.createObjectURL(file);
      setOriginalImageFile(file);
      setOriginalPreview(localPreview);
      setCroppedImageFile(null);
      setCroppedPreview("");

      const reader = new FileReader();
      reader.onload = () => {
        setRawImageSrc(reader.result);
        setCrop({ x: 0, y: 0 });
        setZoom(1);
        if (formData.imageMode === "cropped") {
          setCropModalOpen(true);
        }
      };
      reader.onerror = () => {
        setFormErrors((current) => ({
          ...current,
          image: "Only JPG, JPEG, PNG, and WEBP files are allowed",
        }));
      };
      reader.readAsDataURL(file);
    } else {
      const fieldName = e.target.name;
      let value = e.target.value;

      if (fieldName === "price") {
        value = value.replace(/[^\d.]/g, "");
        const parts = value.split(".");
        if (parts.length > 2) {
          value = `${parts[0]}.${parts.slice(1).join("")}`;
        }
        if (parts[1]?.length > 2) {
          value = `${parts[0]}.${parts[1].slice(0, 2)}`;
        }
      }

      if (fieldName === "stock") {
        value = value.replace(/[^\d]/g, "");
      }

      if (fieldName === "category") {
        setFormData((f) => ({
          ...f,
          category: value,
          sizes: isDressCategory(value) ? f.sizes : [],
        }));
        setFormErrors((current) => ({ ...current, category: "", sizes: "" }));
      } else {
        setFormData((f) => ({ ...f, [fieldName]: value }));
        setFormErrors((current) => ({ ...current, [fieldName]: "" }));
      }
    }
  };

  const handleCropComplete = useCallback((_, croppedPixels) => {
    setCroppedAreaPixels(croppedPixels);
  }, []);

  const handleSaveCroppedImage = async () => {
    try {
      if (!rawImageSrc || !croppedAreaPixels) {
        alert("Please adjust crop area first.");
        return;
      }
      const blob = await getCroppedImageBlob(
        rawImageSrc,
        croppedAreaPixels,
        formData.imagePreset,
      );
      if (!blob) {
        alert("Failed to crop image");
        return;
      }

      const file = new File([blob], `product-${Date.now()}.jpg`, {
        type: "image/jpeg",
      });
      const previewUrl = URL.createObjectURL(file);

      setCroppedImageFile(file);
      setCroppedPreview(previewUrl);
      setOriginalImageFile(null);
      setFormData((f) => ({ ...f, image: "" }));
      setCropModalOpen(false);
      setRawImageSrc("");
    } catch (err) {
      console.error("Crop error:", err);
      alert("Failed to crop image");
    }
  };

  const toggleSize = (size) => {
    setFormData((f) => ({
      ...f,
      sizes: f.sizes.includes(size)
        ? f.sizes.filter((s) => s !== size)
        : [...f.sizes, size],
    }));
    setFormErrors((current) => ({ ...current, sizes: "" }));
  };

  const handleGendersChange = (selectedGenderIds) => {
    // Convert gender IDs to labels for storage
    const genderLabels = selectedGenderIds.map((id) => {
      const gender = GENDER_OPTIONS.find((g) => g.id === id);
      return gender ? gender.label : id;
    });
    setFormData((f) => ({ ...f, genders: genderLabels }));
    setFormErrors((current) => ({ ...current, genders: "" }));
  };

  const handleCategoriesChange = (selectedCategoryIds) => {
    // Convert category IDs to labels for storage
    const categoryLabels = selectedCategoryIds.map((id) => {
      const cat = CATEGORY_OPTIONS.find((c) => c.id === id);
      return cat ? cat.label : id;
    });
    setFormData((f) => ({ ...f, categories: categoryLabels }));
    setFormErrors((current) => ({ ...current, categories: "" }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) {
      return;
    }

    const fileToUpload =
      formData.imageMode === "cropped" ? croppedImageFile : originalImageFile;

    const { errors, normalized } = validateProductForm({
      formData,
      products,
      fileToUpload,
    });

    setFormErrors(errors);
    if (Object.keys(errors).length > 0) {
      setPageMessage({ type: "danger", text: Object.values(errors)[0] });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...normalized,
      };

      // Upload selected file first, then save only the uploaded path/url
      if (fileToUpload) {
        const imageFormData = new FormData();
        imageFormData.append("image", fileToUpload);
        imageFormData.append("imageMode", formData.imageMode || "original");
        imageFormData.append(
          "imagePreset",
          formData.imageMode === "cropped" ? formData.imagePreset : "original",
        );

        const uploadRes = await axios.post(
          "/clothes/upload-image",
          imageFormData,
          {
            headers: { "Content-Type": "multipart/form-data" },
          },
        );

        const uploaded = uploadRes.data?.data || {};
        payload.image = uploaded.imageUrl || "";
        payload.imageUrl = uploaded.imageUrl || "";
        payload.imagePath = uploaded.imagePath || "";
        payload.imageMode =
          uploaded.imageMode || formData.imageMode || "original";
        payload.imagePreset =
          uploaded.imagePreset ||
          (formData.imageMode === "cropped"
            ? formData.imagePreset
            : "original");
      }

      console.log("📤 Submitting product payload:", payload);

      await createProduct(payload);
      setPageMessage({ type: "success", text: "Product added successfully." });
      setShowAddModal(false);
      setFormData(defaultForm);
      setFormErrors({});
      setOriginalImageFile(null);
      setOriginalPreview("");
      setCroppedImageFile(null);
      setCroppedPreview("");
      setCropModalOpen(false);
      setRawImageSrc("");
      setSearchTerm("");
      setActiveTab("products");
      // Refresh the product list
      await fetchProducts();
    } catch (err) {
      console.error("❌ Error saving product:", err);
      const errorMsg =
        err.response?.data?.message || err.message || "Error saving product";
      setPageMessage({ type: "danger", text: errorMsg });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (p) => {
    setEditingProduct(p);
    setEditModalOpen(true);
    setActiveTab("products");
  };

  const handleSaveEdit = async (payload) => {
    if (!editingProduct?._id) {
      throw new Error("Missing product ID for update");
    }

    setSaving(true);
    try {
      await updateProduct(editingProduct._id, payload);
      setPageMessage({
        type: "success",
        text: "Product updated successfully.",
      });
      setEditModalOpen(false);
      setEditingProduct(null);
      await fetchProducts();
      await fetchLowStockAlerts();
      await fetchTopSellers();
      setTimeout(() => setPageMessage(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this product?")) return;
    try {
      await deleteProduct(id);
    } catch {
      alert("Failed to delete");
    }
  };

  const filtered = products.filter(
    (p) =>
      p.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.category?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.productId?.toLowerCase().includes(searchTerm.toLowerCase()),
  );

  const loadImageAsDataUrl = async (src) => {
    const response = await fetch(src);
    const blob = await response.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  const formatArray = (items = []) => {
    const values = Array.isArray(items) ? items.filter(Boolean) : [];
    return values.length > 0 ? values.join(", ") : "-";
  };

  const getCurrentStock = (product) => product.quantity ?? product.stock ?? 0;

  // ── PDF Download Function ──
  const downloadInventoryPDF = async () => {
    try {
      if (!products || products.length === 0) {
        alert("No inventory items to export.");
        return;
      }

      const pdf = new jsPDF("l", "mm", "a4");
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 12;
      let yPos = margin;

      const colors = {
        header: [18, 24, 38],
        accent: [194, 124, 54],
        gold: [176, 141, 87],
        text: [31, 41, 55],
        muted: [107, 114, 128],
        line: [226, 232, 240],
        bg: [250, 248, 245],
        danger: [185, 28, 28],
        warn: [180, 83, 9],
        success: [21, 128, 61],
      };

      const logoSrc = `${window.location.origin}/logo192.png`;
      let logoDataUrl = null;
      try {
        logoDataUrl = await loadImageAsDataUrl(logoSrc);
      } catch (logoErr) {
        console.warn("Logo could not be loaded for PDF export:", logoErr);
      }

      // Header band
      pdf.setFillColor(...colors.header);
      pdf.rect(0, 0, pageWidth, 34, "F");

      if (logoDataUrl) {
        pdf.addImage(logoDataUrl, "PNG", margin, 6, 18, 18);
      } else {
        pdf.setFillColor(...colors.accent);
        pdf.roundedRect(margin, 6, 18, 18, 3, 3, "F");
      }

      pdf.setTextColor(255, 255, 255);
      pdf.setFont("times", "bolditalic");
      pdf.setFontSize(20);
      pdf.text("SWAG CLOTHING", margin + 24, 14);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9);
      pdf.text("Premium Fashion Inventory Report", margin + 24, 21);
      pdf.text(
        "Internal admin export with stock, size, category, and label details",
        margin + 24,
        27,
      );

      pdf.setTextColor(...colors.text);
      yPos = 42;

      const now = new Date();
      const reportDate = now.toLocaleDateString("en-LK");
      const reportTime = now.toLocaleTimeString("en-LK");

      pdf.setFont("times", "bold");
      pdf.setFontSize(16);
      pdf.setTextColor(...colors.header);
      pdf.text("FULL INVENTORY STOCK REPORT", margin, yPos);
      yPos += 6;

      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9);
      pdf.setTextColor(...colors.muted);
      pdf.text(`Generated on ${reportDate} at ${reportTime}`, margin, yPos);
      yPos += 8;

      const totalProducts = products.length;
      const totalStock = products.reduce(
        (sum, product) => sum + getCurrentStock(product),
        0,
      );
      const totalValue = products.reduce(
        (sum, product) =>
          sum + parseFloat(product.price || 0) * getCurrentStock(product),
        0,
      );
      const lowStockItems = products.filter(
        (product) =>
          getCurrentStock(product) > 0 &&
          getCurrentStock(product) <= lowStockThreshold,
      ).length;
      const outOfStockItems = products.filter(
        (product) => getCurrentStock(product) <= 0 || product.isOutOfStock,
      ).length;

      const summaryCards = [
        {
          label: "Total Products",
          value: totalProducts,
          fill: [230, 236, 255],
          text: [55, 65, 81],
        },
        {
          label: "Total Stock",
          value: totalStock,
          fill: [236, 253, 245],
          text: [22, 101, 52],
        },
        {
          label: "Low Stock",
          value: lowStockItems,
          fill: [255, 247, 237],
          text: [180, 83, 9],
        },
        {
          label: "Out of Stock",
          value: outOfStockItems,
          fill: [254, 242, 242],
          text: [185, 28, 28],
        },
      ];

      const cardGap = 4;
      const cardWidth = (pageWidth - 2 * margin - 3 * cardGap) / 4;
      const cardHeight = 18;

      summaryCards.forEach((card, index) => {
        const x = margin + index * (cardWidth + cardGap);
        pdf.setFillColor(...card.fill);
        pdf.roundedRect(x, yPos, cardWidth, cardHeight, 2, 2, "F");
        pdf.setDrawColor(...colors.line);
        pdf.roundedRect(x, yPos, cardWidth, cardHeight, 2, 2);
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(8);
        pdf.setTextColor(...card.text);
        pdf.text(card.label, x + 3, yPos + 6);
        pdf.setFontSize(12);
        pdf.text(String(card.value), x + 3, yPos + 13);
      });

      yPos += cardHeight + 8;

      // Product cards
      products.forEach((product, index) => {
        const currentStock = getCurrentStock(product);
        const status =
          currentStock <= 0 || product.isOutOfStock
            ? "OUT OF STOCK"
            : currentStock <= lowStockThreshold
              ? "LOW STOCK"
              : "IN STOCK";

        const productNameLines = pdf.splitTextToSize(
          product.name || "Unnamed Product",
          120,
        );
        const descriptionLines = pdf.splitTextToSize(
          product.description || "No description provided.",
          165,
        );
        const sizeText = formatArray(product.sizes);
        const genderText = formatArray(product.genders);
        const categoryTags = formatArray(product.categories);
        const labelText =
          [
            product.isFeatured ? "Featured" : null,
            product.isBestSeller ? "Best Seller" : null,
          ]
            .filter(Boolean)
            .join(", ") || "-";

        const blockHeight = Math.max(30, 22 + descriptionLines.length * 4.2);

        if (yPos + blockHeight > pageHeight - 16) {
          pdf.addPage();
          yPos = margin;
        }

        pdf.setFillColor(...colors.bg);
        pdf.roundedRect(
          margin,
          yPos,
          pageWidth - 2 * margin,
          blockHeight,
          3,
          3,
          "F",
        );
        pdf.setDrawColor(...colors.line);
        pdf.roundedRect(
          margin,
          yPos,
          pageWidth - 2 * margin,
          blockHeight,
          3,
          3,
        );

        // Card header
        pdf.setFillColor(...colors.header);
        pdf.roundedRect(margin, yPos, pageWidth - 2 * margin, 10, 3, 3, "F");
        pdf.setFont("times", "bolditalic");
        pdf.setFontSize(11);
        pdf.setTextColor(255, 255, 255);
        pdf.text(
          `${index + 1}. ${product.name || "Unnamed Product"}`,
          margin + 3,
          yPos + 7,
        );
        pdf.setFont("helvetica", "bold");
        pdf.text(
          `Rs ${parseFloat(product.price || 0).toFixed(2)}`,
          pageWidth - margin - 24,
          yPos + 7,
          { align: "right" },
        );

        let rowY = yPos + 15;
        const leftX = margin + 4;
        const rightX = pageWidth / 2 + 4;

        const drawField = (
          x,
          y,
          label,
          value,
          labelColor = colors.muted,
          valueColor = colors.text,
        ) => {
          pdf.setFont("helvetica", "bold");
          pdf.setFontSize(7.5);
          pdf.setTextColor(...labelColor);
          pdf.text(`${label}:`, x, y);
          pdf.setFont("helvetica", "normal");
          pdf.setTextColor(...valueColor);
          pdf.text(String(value || "-"), x + 18, y);
        };

        drawField(leftX, rowY, "Product ID", product.productId || product._id);
        drawField(leftX, rowY + 5, "Category", product.category || "General");
        drawField(leftX, rowY + 10, "Brand", product.brand || "SWAG");
        drawField(
          leftX,
          rowY + 15,
          "Stock",
          currentStock,
          currentStock <= 0
            ? colors.danger
            : currentStock <= lowStockThreshold
              ? colors.warn
              : colors.success,
        );

        drawField(rightX, rowY, "Sizes", sizeText);
        drawField(rightX, rowY + 5, "Genders", genderText);
        drawField(rightX, rowY + 10, "Categories", categoryTags);
        drawField(rightX, rowY + 15, "Labels", labelText);

        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(7.5);
        pdf.setTextColor(...colors.muted);
        pdf.text("Description:", leftX, rowY + 23);
        pdf.setFont("helvetica", "normal");
        pdf.setTextColor(...colors.text);
        pdf.text(descriptionLines, leftX + 19, rowY + 23);

        pdf.setFont("helvetica", "bold");
        pdf.setTextColor(...colors.muted);
        pdf.text(`Status: ${status}`, pageWidth - margin - 4, rowY + 23, {
          align: "right",
        });

        yPos += blockHeight + 5;
      });

      const footerY = pageHeight - 8;
      pdf.setFont("helvetica", "italic");
      pdf.setFontSize(7);
      pdf.setTextColor(...colors.muted);
      pdf.text(
        "Confidential internal report - SWAG Clothing inventory management",
        margin,
        footerY,
      );
      pdf.text(
        `Total Inventory Value: Rs ${totalValue.toFixed(0)}`,
        pageWidth - margin,
        footerY,
        { align: "right" },
      );

      const fileName = `SWAG_FullInventory_${now.toISOString().split("T")[0]}.pdf`;
      pdf.save(fileName);
    } catch (error) {
      console.error("Full inventory PDF error:", error);
      alert(`PDF Error: ${error.message}`);
    }
  };

  // ── PDF Download Function ──
  const downloadLowStockPDF = async () => {
    try {
      if (!lowStockAlerts || lowStockAlerts.length === 0) {
        alert("No low stock items to export.");
        return;
      }

      const pdf = new jsPDF("p", "mm", "a4");
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 15;
      let yPos = margin;

      // Colors
      const colors = {
        primary: [33, 150, 243],
        header: [25, 45, 85],
        text: [31, 41, 55],
        lightGray: [249, 250, 251],
        border: [205, 212, 219],
        red: [197, 48, 48],
      };

      // ─── HEADER SECTION ───
      pdf.setFillColor(...colors.header);
      pdf.rect(0, 0, pageWidth, 45, "F");

      // Logo
      pdf.setFillColor(...colors.primary);
      pdf.circle(margin + 5, 12, 6, "F");
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(6);
      pdf.setFont(undefined, "bold");
      pdf.text("SWAG", margin + 2, 14);

      // Store Info
      pdf.setTextColor(255, 255, 255);
      pdf.setFontSize(14);
      pdf.setFont(undefined, "bold");
      pdf.text("SWAG CLOTHING", margin + 15, 12);

      pdf.setFontSize(9);
      pdf.setFont(undefined, "normal");
      pdf.text("Premium Fashion & Apparel Store", margin + 15, 18);
      pdf.setFontSize(8);
      pdf.text(
        "Email: info@swagclothing.com | Phone: +91-XXXXX-XXXXX",
        margin + 15,
        23,
      );
      pdf.text(
        "Location: Your Store Location | System: Inventory v1.0",
        margin + 15,
        27,
      );

      yPos = 50;

      // ─── TITLE ───
      pdf.setTextColor(...colors.text);
      pdf.setFontSize(13);
      pdf.setFont(undefined, "bold");
      pdf.text("LOW STOCK INVENTORY ALERT REPORT", margin, yPos);
      yPos += 8;

      // ─── METADATA BOX ───
      const now = new Date();
      const reportDate = now.toLocaleDateString("en-LK");
      const reportTime = now.toLocaleTimeString("en-LK");

      pdf.setFillColor(...colors.lightGray);
      pdf.rect(margin, yPos, pageWidth - 2 * margin, 16, "F");
      pdf.setDrawColor(...colors.border);
      pdf.rect(margin, yPos, pageWidth - 2 * margin, 16);

      pdf.setFontSize(8);
      pdf.setFont(undefined, "bold");
      pdf.setTextColor(...colors.header);
      pdf.text(`Date: ${reportDate}`, margin + 3, yPos + 5);
      pdf.text(`Time: ${reportTime}`, margin + 3, yPos + 10);

      pdf.text(
        `Threshold: ${lowStockThreshold} units`,
        pageWidth / 2 + 5,
        yPos + 5,
      );
      pdf.text(
        `Total Items: ${lowStockAlerts.length}`,
        pageWidth / 2 + 5,
        yPos + 10,
      );

      yPos += 20;

      // ─── TABLE (MANUAL) ───
      const colWidths = [8, 35, 18, 18, 10, 18, 20];
      const rowHeight = 6;
      const tableStartX = margin;
      const tableStartY = yPos;

      // Header row
      pdf.setFillColor(...colors.primary);
      pdf.setTextColor(255, 255, 255);
      pdf.setFont(undefined, "bold");
      pdf.setFontSize(8);

      const headers = [
        "#",
        "Product Name",
        "ID",
        "Category",
        "Qty",
        "Status",
        "Price",
      ];
      let headerX = tableStartX;

      headers.forEach((header, idx) => {
        pdf.rect(headerX, tableStartY, colWidths[idx], rowHeight, "F");
        pdf.setDrawColor(...colors.border);
        pdf.rect(headerX, tableStartY, colWidths[idx], rowHeight);

        pdf.setTextColor(255, 255, 255);
        pdf.setFont(undefined, "bold");
        pdf.setFontSize(8);
        const headerAlign =
          idx === 0 || idx === 4 || idx === 5 ? "center" : "left";
        const textX =
          headerAlign === "center" ? headerX + colWidths[idx] / 2 : headerX + 1;

        pdf.text(header, textX, tableStartY + rowHeight - 1.5, {
          align: headerAlign,
        });
        headerX += colWidths[idx];
      });

      // Data rows
      yPos = tableStartY + rowHeight;
      pdf.setFont(undefined, "normal");
      pdf.setFontSize(7.5);

      lowStockAlerts.forEach((product, idx) => {
        const currentStock = product.quantity ?? product.stock ?? 0;
        const status = currentStock <= 0 ? "OUT" : "LOW";

        const rowData = [
          String(idx + 1),
          (product.name || "N/A").substring(0, 20),
          (product.productId || product._id || "N/A").substring(0, 8),
          (product.category || "N/A").substring(0, 12),
          String(currentStock),
          status,
          `Rs ${parseFloat(product.price || 0).toFixed(0)}`,
        ];

        // Alternate row colors
        const isAlternate = idx % 2 === 0;
        if (isAlternate) {
          pdf.setFillColor(245, 245, 245);
          let cellX = tableStartX;
          colWidths.forEach((width) => {
            pdf.rect(cellX, yPos, width, rowHeight, "F");
            cellX += width;
          });
        }

        // Draw cells
        let cellX = tableStartX;
        rowData.forEach((cell, cidx) => {
          pdf.setDrawColor(...colors.border);
          pdf.rect(cellX, yPos, colWidths[cidx], rowHeight);

          // Color-code status cell
          if (cidx === 5) {
            if (cell === "OUT") {
              pdf.setTextColor(153, 27, 27); // Dark red
              pdf.setFillColor(254, 226, 226); // Light red
            } else {
              pdf.setTextColor(146, 64, 14); // Dark yellow
              pdf.setFillColor(254, 243, 199); // Light yellow
            }
            pdf.rect(cellX, yPos, colWidths[cidx], rowHeight, "F");
            pdf.setFont(undefined, "bold");
          } else {
            pdf.setTextColor(...colors.text);
            pdf.setFont(undefined, "normal");
          }

          // Center or left align
          const align =
            cidx === 0 || cidx === 4 || cidx === 5 ? "center" : "left";
          const textX =
            align === "center" ? cellX + colWidths[cidx] / 2 : cellX + 1;

          pdf.setFontSize(7.5);
          pdf.text(String(cell), textX, yPos + rowHeight - 1, { align });
          cellX += colWidths[cidx];
        });

        yPos += rowHeight;

        // Check if we need a new page
        if (yPos > pageHeight - 50) {
          pdf.addPage();
          yPos = margin;
        }
      });

      // ─── SUMMARY SECTION ───
      yPos += 5;
      if (yPos > pageHeight - 35) {
        pdf.addPage();
        yPos = margin;
      }

      pdf.setFillColor(...colors.lightGray);
      pdf.rect(margin, yPos, pageWidth - 2 * margin, 18, "F");
      pdf.setDrawColor(...colors.border);
      pdf.rect(margin, yPos, pageWidth - 2 * margin, 18);

      const outOfStockCount = lowStockAlerts.filter(
        (p) => (p.quantity ?? p.stock ?? 0) <= 0,
      ).length;
      const totalValue = lowStockAlerts.reduce(
        (sum, p) =>
          sum + parseFloat(p.price || 0) * (p.quantity ?? p.stock ?? 0),
        0,
      );

      pdf.setFontSize(7.5);
      pdf.setFont(undefined, "bold");
      pdf.setTextColor(...colors.header);

      const summaryBoxWidth = (pageWidth - 2 * margin) / 3;
      const summaryY = yPos + 4;

      // Box 1: Total Items
      pdf.text("Total Items Below Threshold", margin + 3, summaryY);
      pdf.setFontSize(11);
      pdf.setTextColor(...colors.red);
      pdf.text(String(lowStockAlerts.length), margin + 3, summaryY + 6);

      // Box 2: Out of Stock
      pdf.setFontSize(7.5);
      pdf.setTextColor(...colors.header);
      pdf.text("Out of Stock Items", margin + summaryBoxWidth + 3, summaryY);
      pdf.setFontSize(11);
      pdf.setTextColor(...colors.red);
      pdf.text(
        String(outOfStockCount),
        margin + summaryBoxWidth + 3,
        summaryY + 6,
      );

      // Box 3: Total Value
      pdf.setFontSize(7.5);
      pdf.setTextColor(...colors.header);
      pdf.text(
        "Total Inventory Value",
        margin + 2 * summaryBoxWidth + 3,
        summaryY,
      );
      pdf.setFontSize(10);
      pdf.setTextColor(...colors.primary);
      pdf.text(
        `Rs ${totalValue.toFixed(0)}`,
        margin + 2 * summaryBoxWidth + 3,
        summaryY + 6,
      );

      // ─── FOOTER ───
      const footerY = pageHeight - 10;
      pdf.setFontSize(7);
      pdf.setTextColor(107, 114, 128);
      pdf.setFont(undefined, "normal");
      pdf.text(
        "Confidential - For internal use only. SWAG Clothing Inventory System.",
        margin,
        footerY,
      );
      pdf.text(
        `Generated: ${reportDate} at ${reportTime}`,
        pageWidth - margin - 50,
        footerY,
      );

      // Save PDF
      const fileName = `SWAG_LowStock_${now.toISOString().split("T")[0]}.pdf`;
      pdf.save(fileName);
    } catch (error) {
      console.error("PDF Generation Error:", error);
      alert(`PDF Error: ${error.message}`);
    }
  };

  return (
    <div className="inventory-section">
      {copyToast ? (
        <div className="inventory-copy-toast" role="status" aria-live="polite">
          {copyToast}
        </div>
      ) : null}

      {/* Page header */}
      <div className="page-header">
        <div>
          <h2 className="page-title">Inventory Management</h2>
          <p className="page-subtitle">
            Manage products, stock levels, and categories
          </p>
        </div>
        <div className="header-actions">
          {lowStockAlerts.length > 0 && (
            <button
              className="low-stock-pill"
              onClick={() => setShowLowStockModal(true)}
              title="View low stock products"
            >
              <FiAlertTriangle />
              <span className="low-stock-pill__label">Warning: products below minimum stock level</span>
              <span className="low-stock-pill__badge">{lowStockCount}</span>
            </button>
          )}
          <button
            className="btn-primary"
            onClick={() => {
              setFormData(defaultForm);
              setOriginalImageFile(null);
              setOriginalPreview("");
              setCroppedImageFile(null);
              setCroppedPreview("");
              setFormErrors({});
              setShowAddModal(true);
            }}
          >
            <FiPlus /> Add Product
          </button>
          <button className="btn-primary" onClick={downloadInventoryPDF}>
            <FiDownload /> Download Inventory PDF
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="inventory-stats">
        {[
          {
            label: "Total Products",
            value: products.length,
            color: "linear-gradient(135deg,#667eea,#764ba2)",
          },
          {
            label: "In Stock",
            value: products.filter((p) => (p.quantity ?? p.stock ?? 0) > 0)
              .length,
            color: "linear-gradient(135deg,#43e97b,#38f9d7)",
          },
          {
            label: "Out of Stock",
            value: products.filter(
              (p) => (p.quantity ?? p.stock ?? 0) <= 0 || p.isOutOfStock,
            ).length,
            color: "linear-gradient(135deg,#f5576c,#f093fb)",
          },
          {
            label: "Low Stock",
            value: lowStockCount,
            color: "linear-gradient(135deg,#f6d365,#fda085)",
          },
        ].map((s) => (
          <div className="stat-box" key={s.label}>
            <div className="s-icon" style={{ background: s.color }}>
              <FiPackage />
            </div>
            <div className="s-info">
              <h4>{s.label}</h4>
              <p>{s.value}</p>
            </div>
          </div>
        ))}
      </div>

      {/* Tab navigation */}
      <div className="inventory-tabs">
        {[
          ["products", "📦 Products"],
          ["topSellers", "🏆 Top Sellers"],
          ["alerts", "⚠️ Low Stock Alerts"],
        ].map(([tab, label]) => {
          const isAlertTab = tab === "alerts";
          const shouldWarn = isAlertTab && lowStockCount > 0;
          const isActive = activeTab === tab;

          return (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`inventory-tab-pill ${isActive ? "active" : ""} ${shouldWarn ? "warning" : ""}`}
            >
              {label}
              {isAlertTab && lowStockCount > 0 ? ` (${lowStockCount})` : ""}
            </button>
          );
        })}
      </div>

      {pageMessage && (
        <div
          className={`alert-banner ${pageMessage.type === "success" ? "success" : "danger"}`}
          style={{ marginTop: 0 }}
        >
          {pageMessage.text}
        </div>
      )}

      {/* ── Add Product Modal ── */}
      {showAddModal && (
        <div
          className="product-modal-overlay"
          onClick={() => {
            setShowAddModal(false);
            setFormErrors({});
          }}
        >
          <div
            className="product-modal product-modal--add"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            style={{ maxHeight: "90vh", overflowY: "auto" }}
          >
            <div className="product-modal__header">
              <div>
                <p className="product-modal__eyebrow">Inventory</p>
                <h3>Add New Product</h3>
              </div>
              <button
                type="button"
                className="product-modal__close"
                onClick={() => {
                  setShowAddModal(false);
                  setFormErrors({});
                }}
                aria-label="Close add modal"
              >
                <FiX />
              </button>
            </div>

            <form className="product-modal__body" onSubmit={handleSubmit}>
              <div
                className="product-modal__grid"
                style={{ gridTemplateColumns: "1fr 1fr" }}
              >
                <div>
                  <label>Product Name *</label>
                  <input
                    name="name"
                    placeholder="e.g. Classic White Tee"
                    value={formData.name}
                    onChange={handleChange}
                    className={formErrors.name ? "input-error" : ""}
                  />
                  {formErrors.name ? <p className="field-error">{formErrors.name}</p> : null}
                </div>
                <div>
                  <label>Price (LKR) *</label>
                  <input
                    name="price"
                    type="text"
                    placeholder="0.00"
                    value={formData.price}
                    onChange={handleChange}
                    className={formErrors.price ? "input-error" : ""}
                  />
                  {formErrors.price ? <p className="field-error">{formErrors.price}</p> : null}
                </div>
                <div>
                  <label>Category *</label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleChange}
                    className={formErrors.category ? "input-error" : ""}
                  >
                    <option value="" disabled>
                      Select category
                    </option>
                    {addCategoryOptions.map((category) => (
                      <option key={category} value={category}>
                        {category}
                      </option>
                    ))}
                  </select>
                  {formErrors.category ? <p className="field-error">{formErrors.category}</p> : null}
                </div>
                <div>
                  <label>Brand</label>
                  <input
                    name="brand"
                    placeholder="e.g. SWAG, Nike, Adidas"
                    value={formData.brand}
                    onChange={handleChange}
                    className={formErrors.brand ? "input-error" : ""}
                  />
                  {formErrors.brand ? <p className="field-error">{formErrors.brand}</p> : null}
                </div>
                <div>
                  <label>Stock Quantity *</label>
                  <input
                    name="stock"
                    type="text"
                    min="0"
                    value={formData.stock}
                    onChange={handleChange}
                    className={formErrors.stock ? "input-error" : ""}
                  />
                  {formErrors.stock ? <p className="field-error">{formErrors.stock}</p> : null}
                </div>
                <div>
                  <label>Labels</label>
                  <div
                    style={{ display: "flex", gap: "16px", paddingTop: "8px" }}
                  >
                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                        fontSize: "13px",
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={formData.isFeatured}
                        onChange={(e) =>
                          setFormData((f) => ({
                            ...f,
                            isFeatured: e.target.checked,
                          }))
                        }
                      />
                      Featured
                    </label>
                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                        fontSize: "13px",
                        cursor: "pointer",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={formData.isBestSeller}
                        onChange={(e) =>
                          setFormData((f) => ({
                            ...f,
                            isBestSeller: e.target.checked,
                          }))
                        }
                      />
                      Best Seller
                    </label>
                  </div>
                </div>
                <div style={{ gridColumn: "1 / -1" }}>
                  <DragDropSelector
                    label="Available Item Gender"
                    availableTitle="Available Item Gender"
                    availableItems={GENDER_OPTIONS}
                    showSelectedPanel={false}
                    variant="dropdown"
                    selectedItems={selectedGenderIds}
                    onSelectionChange={handleGendersChange}
                  />
                  {formErrors.genders ? <p className="field-error">{formErrors.genders}</p> : null}
                </div>
                <div style={{ gridColumn: "1 / -1" }}>
                  <DragDropSelector
                    label="Select Category(ies)"
                    availableTitle="Available Items"
                    availableItems={CATEGORY_OPTIONS}
                    showSelectedPanel={false}
                    variant="dropdown"
                    selectedItems={selectedCategoryIds}
                    onSelectionChange={handleCategoriesChange}
                  />
                  {formErrors.categories ? <p className="field-error">{formErrors.categories}</p> : null}
                </div>
                {isDressCategory(formData.category) ? (
                  <div style={{ gridColumn: "1 / -1" }}>
                    <label>Available Sizes (Dress) *</label>
                    <div className="size-checkboxes">
                      {SIZE_OPTIONS.map((size) => (
                        <span
                          key={size}
                          className={`size-cb ${formData.sizes.includes(size) ? "checked" : ""}`}
                          onClick={() => toggleSize(size)}
                        >
                          {size}
                        </span>
                      ))}
                    </div>
                    {formErrors.sizes ? <p className="field-error">{formErrors.sizes}</p> : null}
                  </div>
                ) : null}
                <div style={{ gridColumn: "1 / -1" }}>
                  <label>Description *</label>
                  <textarea
                    name="description"
                    rows="3"
                    placeholder="Product description..."
                    value={formData.description}
                    onChange={handleChange}
                    className={formErrors.description ? "input-error" : ""}
                  />
                  <p className="field-counter">
                    {toWords(formData.description).length} / 300 words
                  </p>
                  {formErrors.description ? <p className="field-error">{formErrors.description}</p> : null}
                </div>
                <div style={{ gridColumn: "1 / -1" }}>
                  <label>Product Image *</label>

                  <input
                    ref={addImageInputRef}
                    name="image"
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp"
                    onChange={handleChange}
                    className="hidden-file-input"
                  />
                  <CustomUploadButton
                    label={
                      formData.imageMode === "cropped"
                        ? "Choose Image to Crop"
                        : "Choose Product Image"
                    }
                    onClick={triggerAddImagePicker}
                    hint="Allowed: JPG, JPEG, PNG, WEBP. Max size: 2MB."
                    icon={FiUpload}
                  />
                  <small
                    style={{
                      color: "#6b7280",
                      display: "block",
                      marginTop: "6px",
                    }}
                  >
                    {formData.imageMode === "cropped"
                      ? `Crop preset: ${CROP_PRESETS[formData.imagePreset]?.label || "Portrait (1200x1500)"}`
                      : "Original image will be uploaded as selected"}
                  </small>
                  {(formData.imageMode === "cropped"
                    ? croppedPreview || formData.image
                    : originalPreview || formData.image) && (
                    <img
                      src={
                        formData.imageMode === "cropped"
                          ? croppedPreview || formData.image
                          : originalPreview || formData.image
                      }
                      alt="preview"
                      style={IMAGE_PREVIEW_STYLE}
                    />
                  )}
                  {formData.imageMode === "cropped" &&
                    rawImageSrc &&
                    !croppedPreview && (
                      <button
                        type="button"
                        className="btn-edit-inv"
                        style={{ marginTop: "8px" }}
                        onClick={() => setCropModalOpen(true)}
                      >
                        Open Cropper
                      </button>
                    )}
                  {formErrors.image ? <p className="field-error">{formErrors.image}</p> : null}
                </div>
              </div>
              <div className="product-modal__footer">
                <button
                  type="submit"
                  className="btn-primary-inv"
                  disabled={saving}
                >
                  <FiPlus /> {saving ? "Saving..." : "Add Product"}
                </button>
                <button
                  type="button"
                  className="btn-cancel-inv"
                  onClick={() => {
                    setShowAddModal(false);
                    setFormData(defaultForm);
                    setOriginalImageFile(null);
                    setOriginalPreview("");
                    setCroppedImageFile(null);
                    setCroppedPreview("");
                    setFormErrors({});
                  }}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <EditProductModal
        open={editModalOpen}
        product={editingProduct}
        onClose={() => {
          setEditModalOpen(false);
          setEditingProduct(null);
        }}
        onSave={handleSaveEdit}
        saving={saving}
        lowStockThreshold={lowStockThreshold}
      />

      {showQRModal && qrProductData && (
        <QRCodeModal
          productId={qrProductData.id}
          productName={qrProductData.name}
          onClose={() => {
            setShowQRModal(false);
            setQRProductData(null);
          }}
        />
      )}

      {cropModalOpen && (
        <div
          className="cropper-modal-overlay"
          onClick={() => setCropModalOpen(false)}
        >
          <div
            className="cropper-modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <h3>Crop Product Image</h3>
            <p>Adjust image to fit the 1:1 product frame.</p>

            <div className="cropper-wrapper">
              <Cropper
                image={rawImageSrc}
                crop={crop}
                zoom={zoom}
                aspect={
                  (
                    CROP_PRESETS[formData.imagePreset] ||
                    CROP_PRESETS["1200x1500"]
                  ).aspect
                }
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={handleCropComplete}
                cropShape="rect"
                objectFit="cover"
                showGrid
              />
            </div>

            <div className="cropper-controls">
              <label htmlFor="zoomRange">Zoom</label>
              <input
                id="zoomRange"
                type="range"
                min={1}
                max={3.5}
                step={0.1}
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
              />
            </div>

            <div className="cropper-actions">
              <button
                type="button"
                className="btn-cancel-inv"
                onClick={() => setCropModalOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn-primary-inv"
                onClick={handleSaveCroppedImage}
              >
                Save Cropped Image
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Products Table ── */}
      {activeTab === "products" && (
        <div className="inv-table-card">
          <div className="inv-table-header">
            <h3>Product List ({filtered.length})</h3>
            <div className="inv-search-box">
              <FiSearch />
              <input
                placeholder="Search by name, category, ID..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
          {loading ? (
            <p style={{ padding: "24px", textAlign: "center" }}>Loading...</p>
          ) : (
            <div style={{ overflowX: "auto" }}>
              <table className="inv-table">
                <thead>
                  <tr>
                    <th>Image</th>
                    <th>Product</th>
                    <th>Category</th>
                    <th>Price</th>
                    <th>Stock</th>
                    <th>Sizes</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((p) => {
                    const currentQty = p.quantity ?? p.stock ?? 0;
                    const stockClass =
                      currentQty <= 0 || p.isOutOfStock
                        ? "out"
                        : currentQty <= lowStockThreshold
                          ? "low"
                          : "ok";
                    return (
                      <tr key={p._id}>
                        <td>
                          {p.image && (
                            <img
                              src={p.image}
                              alt={p.name}
                              className="prod-img"
                            />
                          )}
                        </td>
                        <td>
                          <div className="prod-name">{p.name}</div>
                          <div className="prod-id-row">
                            <div className="prod-id">{p.productId}</div>
                            <button
                              type="button"
                              className="prod-id-copy-btn"
                              onClick={() => copyProductId(p.productId || p._id)}
                              aria-label={`Copy product ID ${p.productId || p._id}`}
                              title="Copy product ID"
                            >
                              <FiCopy />
                            </button>
                          </div>
                          <div className="product-inline-badges">
                            {p.isBestSeller && (
                              <span className="table-badge table-badge-best">
                                Best Seller
                              </span>
                            )}
                            {p.isFeatured && (
                              <span className="table-badge table-badge-featured">
                                Featured
                              </span>
                            )}
                          </div>
                        </td>
                        <td>
                          <span className="category-tag">
                            {p.category || "General"}
                          </span>
                        </td>
                        <td style={{ fontWeight: 600 }}>
                          Rs {parseFloat(p.price).toFixed(2)}
                        </td>
                        <td>
                          <span className={`stock-badge ${stockClass}`}>
                            {currentQty <= 0
                              ? "Out of Stock"
                              : currentQty <= lowStockThreshold
                                ? `Low (${currentQty})`
                                : currentQty}
                          </span>
                        </td>
                        <td>
                          <div
                            style={{
                              display: "flex",
                              flexWrap: "wrap",
                              gap: "4px",
                            }}
                          >
                            {(p.sizes || []).map((s, i) => (
                              <span
                                key={i}
                                style={{
                                  background: "#eef2ff",
                                  color: "#4c63d2",
                                  padding: "2px 6px",
                                  borderRadius: "4px",
                                  fontSize: "11px",
                                }}
                              >
                                {s}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td>
                          <div className="action-btns-inv">
                            <button
                              className="btn-edit-inv"
                              onClick={() => {
                                setQRProductData({ id: p._id, name: p.name });
                                setShowQRModal(true);
                              }}
                              title="Show QR Code"
                              aria-label="Show QR Code"
                              style={{ color: '#667eea' }}
                            >
                              <FiShare2 />
                            </button>
                            <button
                              className="btn-edit-inv"
                              onClick={() => handleEdit(p)}
                              title="Edit product"
                              aria-label="Edit product"
                            >
                              <FiEdit />
                            </button>
                            <button
                              className="btn-del-inv"
                              onClick={() => handleDelete(p._id)}
                              title="Delete product"
                              aria-label="Delete product"
                            >
                              <FiTrash2 />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── Top Sellers ── */}
      {activeTab === "topSellers" && (
        <div className="section-card">
          <h3>
            <FiTrendingUp /> Top Selling Products
          </h3>
          {topSellers.length === 0 ? (
            <p style={{ color: "#718096" }}>
              No sales data yet. Top sellers will appear here after orders are
              processed.
            </p>
          ) : (
            <div className="top-sellers-grid">
              {topSellers.map((p, i) => (
                <div className="top-seller-card" key={p._id}>
                  <span className="rank-badge">#{i + 1}</span>
                  {p.image && <img src={p.image} alt={p.name} />}
                  <h4>{p.name}</h4>
                  <p>{p.category}</p>
                  <p className="sold-count">{p.totalSold} sold</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Low Stock Alerts ── */}
      {activeTab === "alerts" && (
        <div className="section-card">
          <h3>
            <FiAlertTriangle /> Low Stock Alerts
          </h3>
          {lowStockAlerts.length === 0 ? (
            <div className="alert-banner success">
              ✅ All products are well stocked!
            </div>
          ) : (
            <table className="inv-table">
              <thead>
                <tr>
                  <th>Product Name</th>
                  <th>Category</th>
                  <th>Current Quantity</th>
                  <th>Price</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {lowStockAlerts.map((p) => (
                  <tr key={p._id}>
                    <td>
                      <div className="prod-name">{p.name}</div>
                      <div className="prod-id">{p.productId}</div>
                    </td>
                    <td>
                      <span className="category-tag">
                        {p.category || "General"}
                      </span>
                    </td>
                    <td>
                      <span className="stock-badge low">
                        {p.quantity ?? p.stock ?? 0}
                      </span>
                    </td>
                    <td style={{ fontWeight: 600 }}>
                      Rs {parseFloat(p.price || 0).toFixed(2)}
                    </td>
                    <td>
                      <button
                        className="btn-edit-inv"
                        onClick={() => {
                          handleEdit(p);
                          setActiveTab("products");
                        }}
                      >
                        <FiEdit /> Restock
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Low Stock Alerts Modal */}
      {showLowStockModal && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            backdropFilter: "blur(4px)",
          }}
          onClick={() => setShowLowStockModal(false)}
        >
          <div
            style={{
              background: "white",
              borderRadius: "12px",
              border: "1px solid #e2e8f0",
              maxWidth: "800px",
              maxHeight: "80vh",
              width: "90%",
              overflowY: "auto",
              boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "20px 24px",
                borderBottom: "1px solid #e2e8f0",
                background: "#fef2f2",
              }}
            >
              <div
                style={{ display: "flex", alignItems: "center", gap: "12px" }}
              >
                <FiAlertTriangle
                  style={{ color: "#c53030", fontSize: "24px" }}
                />
                <h2
                  style={{
                    fontSize: "20px",
                    fontWeight: 700,
                    color: "#1f2937",
                    margin: 0,
                  }}
                >
                  Low Stock Alerts
                </h2>
                <span
                  style={{
                    background: "#fed7d7",
                    color: "#9b2c2c",
                    padding: "2px 10px",
                    borderRadius: "20px",
                    fontSize: "12px",
                    fontWeight: 600,
                  }}
                >
                  {lowStockCount} item{lowStockCount !== 1 ? "s" : ""}
                </span>
              </div>
              <button
                onClick={() => setShowLowStockModal(false)}
                style={{
                  background: "none",
                  border: "none",
                  fontSize: "24px",
                  cursor: "pointer",
                  color: "#6b7280",
                  transition: "color 0.2s",
                }}
                onMouseEnter={(e) => (e.target.style.color = "#1f2937")}
                onMouseLeave={(e) => (e.target.style.color = "#6b7280")}
              >
                ✕
              </button>
            </div>

            {/* Modal Content */}
            <div style={{ padding: "24px" }}>
              {lowStockAlerts.length === 0 ? (
                <div
                  style={{
                    textAlign: "center",
                    padding: "40px 20px",
                    color: "#6b7280",
                  }}
                >
                  <div style={{ fontSize: "48px", marginBottom: "12px" }}>
                    ✅
                  </div>
                  <p
                    style={{
                      fontSize: "16px",
                      fontWeight: 500,
                      marginBottom: "8px",
                    }}
                  >
                    All products are well stocked!
                  </p>
                  <p style={{ fontSize: "14px", color: "#9ca3af" }}>
                    No items are below the threshold of {lowStockThreshold}{" "}
                    units.
                  </p>
                </div>
              ) : (
                <div>
                  <p
                    style={{
                      fontSize: "13px",
                      color: "#6b7280",
                      marginBottom: "16px",
                      background: "#f9fafb",
                      padding: "12px 16px",
                      borderRadius: "8px",
                      borderLeft: "3px solid #f97316",
                    }}
                  >
                    ℹ️ Low Stock Threshold:{" "}
                    <strong>{lowStockThreshold} units</strong>
                  </p>
                  <div
                    id="low-stock-table"
                    style={{
                      background: "white",
                      borderRadius: "8px",
                      overflow: "hidden",
                    }}
                  >
                    <table
                      style={{
                        width: "100%",
                        borderCollapse: "collapse",
                        fontSize: "13px",
                      }}
                    >
                      <thead>
                        <tr
                          style={{
                            background: "#f9fafb",
                            borderBottom: "2px solid #e5e7eb",
                          }}
                        >
                          <th
                            style={{
                              padding: "12px",
                              textAlign: "left",
                              fontWeight: 600,
                              color: "#374151",
                            }}
                          >
                            Product Name
                          </th>
                          <th
                            style={{
                              padding: "12px",
                              textAlign: "left",
                              fontWeight: 600,
                              color: "#374151",
                            }}
                          >
                            Product ID
                          </th>
                          <th
                            style={{
                              padding: "12px",
                              textAlign: "left",
                              fontWeight: 600,
                              color: "#374151",
                            }}
                          >
                            Category
                          </th>
                          <th
                            style={{
                              padding: "12px",
                              textAlign: "center",
                              fontWeight: 600,
                              color: "#374151",
                            }}
                          >
                            Current Stock
                          </th>
                          <th
                            style={{
                              padding: "12px",
                              textAlign: "center",
                              fontWeight: 600,
                              color: "#374151",
                            }}
                          >
                            Status
                          </th>
                          <th
                            style={{
                              padding: "12px",
                              textAlign: "right",
                              fontWeight: 600,
                              color: "#374151",
                            }}
                          >
                            Unit Price
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {lowStockAlerts.map((product, idx) => {
                          const currentStock =
                            product.quantity ?? product.stock ?? 0;
                          const isOutOfStock = currentStock <= 0;
                          const status = isOutOfStock
                            ? "Out of Stock"
                            : "Low Stock";

                          return (
                            <tr
                              key={product._id || idx}
                              style={{
                                borderBottom: "1px solid #e5e7eb",
                                transition: "background 0.2s",
                              }}
                              onMouseEnter={(e) =>
                                (e.currentTarget.style.background = "#f9fafb")
                              }
                              onMouseLeave={(e) =>
                                (e.currentTarget.style.background = "white")
                              }
                            >
                              <td
                                style={{
                                  padding: "12px",
                                  fontSize: "13px",
                                  color: "#1f2937",
                                  fontWeight: 500,
                                }}
                              >
                                {product.name}
                              </td>
                              <td
                                style={{
                                  padding: "12px",
                                  fontSize: "12px",
                                  color: "#6b7280",
                                  fontFamily: "monospace",
                                }}
                              >
                                {product.productId || product._id}
                              </td>
                              <td
                                style={{
                                  padding: "12px",
                                  fontSize: "13px",
                                  color: "#6b7280",
                                }}
                              >
                                <span
                                  style={{
                                    background: "#f3f4f6",
                                    padding: "4px 8px",
                                    borderRadius: "4px",
                                    fontSize: "12px",
                                    display: "inline-block",
                                  }}
                                >
                                  {product.category || "—"}
                                </span>
                              </td>
                              <td
                                style={{
                                  padding: "12px",
                                  textAlign: "center",
                                  fontWeight: 600,
                                  fontSize: "13px",
                                  color: isOutOfStock ? "#991b1b" : "#92400e",
                                }}
                              >
                                <span
                                  style={{
                                    background: isOutOfStock
                                      ? "#fee2e2"
                                      : "#fef3c7",
                                    color: isOutOfStock ? "#991b1b" : "#92400e",
                                    padding: "4px 12px",
                                    borderRadius: "4px",
                                    display: "inline-block",
                                    minWidth: "40px",
                                  }}
                                >
                                  {currentStock}
                                </span>
                              </td>
                              <td
                                style={{
                                  padding: "12px",
                                  textAlign: "center",
                                  fontSize: "12px",
                                }}
                              >
                                <span
                                  style={{
                                    background: isOutOfStock
                                      ? "#fecaca"
                                      : "#fbbf24",
                                    color: isOutOfStock ? "#7f1d1d" : "#78350f",
                                    padding: "4px 12px",
                                    borderRadius: "4px",
                                    fontWeight: 600,
                                    display: "inline-block",
                                  }}
                                >
                                  {status}
                                </span>
                              </td>
                              <td
                                style={{
                                  padding: "12px",
                                  textAlign: "right",
                                  fontSize: "13px",
                                  fontWeight: 500,
                                  color: "#1f2937",
                                }}
                              >
                                Rs {parseFloat(product.price || 0).toFixed(2)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Stock Summary */}
                  <div
                    style={{
                      marginTop: "16px",
                      padding: "12px 16px",
                      background: "#f9fafb",
                      borderRadius: "8px",
                      display: "grid",
                      gridTemplateColumns:
                        "repeat(auto-fit, minmax(200px, 1fr))",
                      gap: "16px",
                      fontSize: "13px",
                    }}
                  >
                    <div>
                      <span style={{ color: "#6b7280" }}>
                        Total Items Below Threshold
                      </span>
                      <p
                        style={{
                          margin: "4px 0 0 0",
                          fontSize: "18px",
                          fontWeight: 700,
                          color: "#c53030",
                        }}
                      >
                        {lowStockAlerts.length}
                      </p>
                    </div>
                    <div>
                      <span style={{ color: "#6b7280" }}>
                        Out of Stock Items
                      </span>
                      <p
                        style={{
                          margin: "4px 0 0 0",
                          fontSize: "18px",
                          fontWeight: 700,
                          color: "#991b1b",
                        }}
                      >
                        {
                          lowStockAlerts.filter(
                            (p) => (p.quantity ?? p.stock ?? 0) <= 0,
                          ).length
                        }
                      </p>
                    </div>
                    <div>
                      <span style={{ color: "#6b7280" }}>
                        Total Value at Risk
                      </span>
                      <p
                        style={{
                          margin: "4px 0 0 0",
                          fontSize: "18px",
                          fontWeight: 700,
                          color: "#1f2937",
                        }}
                      >
                        Rs{" "}
                        {lowStockAlerts
                          .reduce(
                            (sum, p) =>
                              sum +
                              parseFloat(p.price || 0) *
                                (p.quantity ?? p.stock ?? 0),
                            0,
                          )
                          .toFixed(2)}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div
              style={{
                display: "flex",
                gap: "12px",
                justifyContent: "flex-end",
                padding: "16px 24px",
                borderTop: "1px solid #e2e8f0",
                background: "#f9fafb",
              }}
            >
              <button
                onClick={downloadLowStockPDF}
                disabled={lowStockAlerts.length === 0}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "8px 16px",
                  borderRadius: "8px",
                  border: "1px solid #d1d5db",
                  background: lowStockAlerts.length === 0 ? "#e5e7eb" : "white",
                  color: lowStockAlerts.length === 0 ? "#9ca3af" : "#4b5563",
                  fontWeight: 500,
                  fontSize: "14px",
                  cursor:
                    lowStockAlerts.length === 0 ? "not-allowed" : "pointer",
                  transition: "all 0.2s",
                }}
                onMouseEnter={(e) => {
                  if (lowStockAlerts.length > 0) {
                    e.target.style.background = "#f3f4f6";
                    e.target.style.borderColor = "#9ca3af";
                  }
                }}
                onMouseLeave={(e) => {
                  if (lowStockAlerts.length > 0) {
                    e.target.style.background = "white";
                    e.target.style.borderColor = "#d1d5db";
                  }
                }}
                title={
                  lowStockAlerts.length === 0
                    ? "No items to download"
                    : "Download as PDF"
                }
              >
                <FiDownload /> Download PDF
              </button>
              <button
                onClick={() => setShowLowStockModal(false)}
                style={{
                  padding: "8px 16px",
                  borderRadius: "8px",
                  border: "1px solid #d1d5db",
                  background: "white",
                  color: "#374151",
                  fontWeight: 500,
                  fontSize: "14px",
                  cursor: "pointer",
                  transition: "all 0.2s",
                }}
                onMouseEnter={(e) => {
                  e.target.style.background = "#f3f4f6";
                  e.target.style.borderColor = "#9ca3af";
                }}
                onMouseLeave={(e) => {
                  e.target.style.background = "white";
                  e.target.style.borderColor = "#d1d5db";
                }}
              >
                Close
              </button>
              <button
                onClick={() => {
                  setShowLowStockModal(false);
                  setActiveTab("alerts");
                }}
                style={{
                  padding: "8px 16px",
                  borderRadius: "8px",
                  border: "none",
                  background: "#dc2626",
                  color: "white",
                  fontWeight: 500,
                  fontSize: "14px",
                  cursor: "pointer",
                  transition: "all 0.2s",
                }}
                onMouseEnter={(e) => (e.target.style.background = "#b91c1c")}
                onMouseLeave={(e) => (e.target.style.background = "#dc2626")}
              >
                View Full Details
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default InventoryPage;
