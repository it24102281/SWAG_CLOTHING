// controllers/clothController.js (expanded MVC Controller)
// MVC Layer: Controller – Handles Inventory Management business logic

const Cloth = require("../models/Cloth");
const LOW_STOCK_THRESHOLD = 10;
const SAFE_MAX_PRICE = 1000000;
const MAX_DESCRIPTION_WORDS = 300;
const VALID_GENDERS = new Set(["Men", "Women", "Unisex", "Kids", "Male", "Female"]);
const VALID_CATEGORIES = new Set(["Shirt", "T-shirt", "Dress", "Jacket", "Pants", "Shorts", "Skirt", "Hoodie", "Sweater", "Accessories", "Activewear", "Casual", "Formal", "Others"]);
const VALID_SIZES = new Set(["XS", "S", "M", "L", "XL", "XXL"]);

const stripUnsafeTags = (value = "") => String(value).replace(/<[^>]*>/g, "");
const normalizeSpace = (value = "") => stripUnsafeTags(value).replace(/\s+/g, " ").trim();
const toWords = (value = "") => normalizeSpace(value).split(/\s+/).filter(Boolean);
const hasOnlySymbols = (value = "") => !/[A-Za-z0-9]/.test(String(value));
const hasMeaningfulText = (value = "") => /[A-Za-z]/.test(String(value));
const hasHtmlOrScript = (value = "") => /<[^>]*>|javascript:|on\w+\s*=|<\s*script/i.test(String(value));

const normalizeGenderLabel = (value = "") => {
  const normalized = normalizeSpace(value).toLowerCase();
  if (normalized === "male") return "Men";
  if (normalized === "female") return "Women";
  if (normalized === "men") return "Men";
  if (normalized === "women") return "Women";
  if (normalized === "unisex") return "Unisex";
  if (normalized === "kids") return "Kids";
  return normalizeSpace(value);
};

const isDressCategory = (value = "") => normalizeSpace(value).toLowerCase() === "dress";

const hasSpamRepetition = (value = "") => {
  const words = toWords(value).map((word) => word.toLowerCase());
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

const rewriteLocalhostUrl = (url, req) => {
  if (!url || typeof url !== "string" || !req) {
    return url || "";
  }

  const currentOrigin = `${req.protocol}://${req.get("host")}`;

  return url.replace(/^https?:\/\/localhost:\d+/i, currentOrigin);
};

const normalizeProduct = (cloth, req) => {
  if (!cloth) {
    return cloth;
  }

  const plain = typeof cloth.toObject === "function" ? cloth.toObject() : cloth;
  const imageEntries = [];
  const normalizedImage = rewriteLocalhostUrl(plain.image, req);
  const normalizedImageUrl = rewriteLocalhostUrl(plain.imageUrl, req);

  if (normalizedImage) {
    imageEntries.push({ url: normalizedImage, alt: plain.name || "Product image" });
  }

  if (Array.isArray(plain.images)) {
    plain.images.forEach((entry) => {
      if (!entry) {
        return;
      }
      if (typeof entry === "string") {
        imageEntries.push({ url: rewriteLocalhostUrl(entry, req), alt: plain.name || "Product image" });
        return;
      }
      if (entry.url) {
        imageEntries.push({ url: rewriteLocalhostUrl(entry.url, req), alt: entry.alt || plain.name || "Product image" });
      }
    });
  }

  const normalizedImages = Array.from(
    new Map(imageEntries.filter((entry) => entry.url).map((entry) => [entry.url, entry])).values()
  );

  return {
    ...plain,
    image: normalizedImages[0]?.url || normalizedImage || normalizedImageUrl || "",
    imageUrl: normalizedImageUrl || normalizedImage || normalizedImages[0]?.url || "",
    imagePath: plain.imagePath || "",
    imageMode: plain.imageMode || "original",
    imagePreset: plain.imagePreset || "original",
    featured: plain.featured ?? plain.isFeatured ?? false,
    bestSeller: plain.bestSeller ?? plain.isBestSeller ?? false,
    images: normalizedImages,
    colors: Array.isArray(plain.colors) ? plain.colors.filter(Boolean) : [],
    sizeGuide: Array.isArray(plain.sizeGuide) ? plain.sizeGuide : [],
    details: Array.isArray(plain.details) ? plain.details.filter(Boolean) : [],
    fabricCare: Array.isArray(plain.fabricCare) ? plain.fabricCare.filter(Boolean) : [],
    shippingReturns: Array.isArray(plain.shippingReturns) ? plain.shippingReturns.filter(Boolean) : [],
    sizes: Array.isArray(plain.sizes) ? plain.sizes.filter(Boolean) : [],
    ratingAverage: Number(plain.ratingAverage || 0),
    reviewCount: Number(plain.reviewCount || 0),
    discount: Number(plain.discount || 0),
    isActive: plain.isActive !== false,
    quantity: plain.quantity ?? plain.stock ?? 0,
    stock: plain.stock ?? plain.quantity ?? 0,
  };
};

// ─────────────────────────────────────────────────────────────
// HELPER: Generate Product ID
// Format: CAT-BRAND-0001 (e.g., SHR-NIK-0001)
// ─────────────────────────────────────────────────────────────
const generateProductId = async (category, brand) => {
  const normalizedCategory = String(category || "GEN").replace(/[^A-Z]/gi, "").toUpperCase() || "GEN";
  const normalizedBrand = String(brand || "SWG").replace(/[^A-Z]/gi, "").toUpperCase() || "SWG";
  const catCode = normalizedCategory.substring(0, 3).padEnd(3, "X");
  const brandCode = normalizedBrand.substring(0, 3).padEnd(3, "X");
  const count = await Cloth.countDocuments();
  const seq = String(count + 1).padStart(4, "0");
  return `${catCode}-${brandCode}-${seq}`;
};

const parseFormArray = (value) => {
  if (Array.isArray(value)) {
    return value.filter(Boolean);
  }

  if (typeof value !== "string" || !value.trim()) {
    return undefined;
  }

  try {
    const parsed = JSON.parse(value);
    if (Array.isArray(parsed)) {
      return parsed.filter(Boolean);
    }
  } catch (error) {
    // Fall through to comma-separated handling.
  }

  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
};

const validateProductPayload = async ({ body = {}, isUpdate = false, currentId = null }) => {
  const name = normalizeSpace(body.name || "");
  const brand = normalizeSpace(body.brand || "");
  const category = normalizeSpace(body.category || "");
  const descriptionInput = String(body.description || "");
  const description = stripUnsafeTags(descriptionInput).trim();
  const descriptionWords = toWords(description);
  const priceRaw = String(body.price ?? "").trim();
  const stockRaw = String(body.stock ?? body.quantity ?? "").trim();

  const genders = Array.from(
    new Set((parseFormArray(body.genders) || []).map((entry) => normalizeGenderLabel(entry)).filter(Boolean))
  );
  const categories = Array.from(
    new Set((parseFormArray(body.categories) || []).map((entry) => normalizeSpace(entry)).filter(Boolean))
  );
  const sizes = Array.from(
    new Set((parseFormArray(body.sizes) || []).map((entry) => normalizeSpace(entry).toUpperCase()).filter(Boolean))
  );
  const requiresSizeSelection = isDressCategory(category);

  if (!name) {
    return { ok: false, message: "Product name is required" };
  }
  if (name.length < 3) {
    return { ok: false, message: "Product name must be at least 3 characters" };
  }
  if (name.length > 30) {
    return { ok: false, message: "Product name cannot exceed 30 characters" };
  }
  if (!/[A-Za-z]/.test(name) || /^\d+$/.test(name) || hasOnlySymbols(name)) {
    return { ok: false, message: "Product name must contain meaningful letters" };
  }

  if (!priceRaw) {
    return { ok: false, message: "Price is required" };
  }
  if (!/^\d+(\.\d{1,2})?$/.test(priceRaw)) {
    return { ok: false, message: "Enter a valid price" };
  }
  const price = Number(priceRaw);
  if (!Number.isFinite(price) || price <= 0) {
    return { ok: false, message: "Price must be greater than 0" };
  }
  if (price > SAFE_MAX_PRICE) {
    return { ok: false, message: `Price cannot exceed Rs ${SAFE_MAX_PRICE}` };
  }

  if (!category || !VALID_CATEGORIES.has(category)) {
    return { ok: false, message: "Category is required" };
  }

  if (brand) {
    if (brand.length < 2 || brand.length > 50 || hasOnlySymbols(brand)) {
      return { ok: false, message: "Enter a valid brand name" };
    }
  }

  if (!stockRaw) {
    return { ok: false, message: "Stock quantity is required" };
  }
  if (!/^\d+$/.test(stockRaw)) {
    return { ok: false, message: "Stock quantity must be a whole number" };
  }
  const stock = Number(stockRaw);
  if (!Number.isInteger(stock) || stock < 0) {
    return { ok: false, message: "Stock quantity must be 0 or more" };
  }

  if (!genders.length || genders.some((entry) => !VALID_GENDERS.has(entry))) {
    return { ok: false, message: "Please select available item gender" };
  }

  if (!categories.length || categories.some((entry) => !VALID_CATEGORIES.has(entry))) {
    return { ok: false, message: "Please select at least one category" };
  }

  if (requiresSizeSelection && (!sizes.length || sizes.some((entry) => !VALID_SIZES.has(entry)))) {
    return { ok: false, message: "Please select at least one size for Dress" };
  }

  if (!requiresSizeSelection && sizes.length && sizes.some((entry) => !VALID_SIZES.has(entry))) {
    return { ok: false, message: "Please select valid sizes" };
  }

  if (!description) {
    return { ok: false, message: "Description is required" };
  }
  if (description.length < 20) {
    return { ok: false, message: "Description must be at least 20 characters" };
  }
  if (descriptionWords.length > MAX_DESCRIPTION_WORDS) {
    return { ok: false, message: "Description cannot exceed 300 words" };
  }
  if (!hasMeaningfulText(description) || hasSpamRepetition(description) || hasHtmlOrScript(descriptionInput)) {
    return { ok: false, message: "Please enter a meaningful description" };
  }

  if (!isUpdate && !normalizeSpace(body.image || body.imageUrl || "")) {
    return { ok: false, message: "Product image is required" };
  }

  const duplicateFilter = {
    name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
    category,
    brand,
  };

  if (currentId) {
    duplicateFilter._id = { $ne: currentId };
  }

  const potentialDuplicates = await Cloth.find(duplicateFilter)
    .select("name category brand sizes")
    .lean();

  const hasDuplicate = potentialDuplicates.some((item) => {
    const existingSizes = Array.from(new Set((Array.isArray(item.sizes) ? item.sizes : []).map((entry) => normalizeSpace(entry).toUpperCase())));
    if (!sizes.length || !existingSizes.length) {
      return true;
    }
    return sizes.some((size) => existingSizes.includes(size));
  });

  if (hasDuplicate) {
    return { ok: false, message: "A similar product already exists" };
  }

  return {
    ok: true,
    data: {
      ...body,
      name,
      category,
      brand,
      description,
      price,
      stock,
      quantity: stock,
      genders,
      categories,
      sizes,
      isFeatured: body.isFeatured === true || body.isFeatured === "true" || body.featured === true || body.featured === "true",
      isBestSeller: body.isBestSeller === true || body.isBestSeller === "true" || body.bestSeller === true || body.bestSeller === "true",
      featured: body.isFeatured === true || body.isFeatured === "true" || body.featured === true || body.featured === "true",
      bestSeller: body.isBestSeller === true || body.isBestSeller === "true" || body.bestSeller === true || body.bestSeller === "true",
    },
  };
};

// ─────────────────────────────────────────────────────────────
// CREATE
// ─────────────────────────────────────────────────────────────

/**
 * Add new product with auto-generated productId
 */
const createCloth = async (req, res) => {
  try {
    const validation = await validateProductPayload({
      body: req.body,
      isUpdate: false,
    });
    if (!validation.ok) {
      return res.status(400).json({ message: validation.message });
    }

    console.log("[CREATE] Creating new product:", validation.data.name);
    console.log("[CREATE] Payload size:", JSON.stringify(req.body).length, "bytes");
    
    const { category, brand } = validation.data;
    const productId = await generateProductId(category, brand);

    const normalizedImageUrl = validation.data.imageUrl || validation.data.image || "";
    const normalizedImagePath = validation.data.imagePath || "";
    const normalizedImageMode = validation.data.imageMode === "cropped" ? "cropped" : "original";
    const normalizedImagePreset = validation.data.imagePreset || (normalizedImageMode === "cropped" ? "1200x1500" : "original");

    const cloth = new Cloth({
      ...validation.data,
      productId,
      name: validation.data.name,
      price: validation.data.price,
      category: validation.data.category,
      image: normalizedImageUrl,
      imageUrl: normalizedImageUrl,
      imagePath: normalizedImagePath,
      imageMode: normalizedImageMode,
      imagePreset: normalizedImagePreset,
      isFeatured: validation.data.isFeatured,
      isBestSeller: validation.data.isBestSeller,
      featured: validation.data.featured,
      bestSeller: validation.data.bestSeller,
      sizes: validation.data.sizes,
      quantity: validation.data.quantity,
      stock: validation.data.stock,
    });
    const savedCloth = await cloth.save();
    console.log("[✓ CREATE] Product saved successfully:", savedCloth._id, savedCloth.name);
    res.status(201).json({ success: true, data: normalizeProduct(savedCloth, req), message: "Product created successfully" });
  } catch (err) {
    console.error("[✗ CREATE] Error:", err.message);
    // Check if it's a validation error from Mongoose
    if (err.name === "ValidationError") {
      const messages = Object.values(err.errors).map(e => e.message);
      return res.status(400).json({ message: messages.join(", ") });
    }
    res.status(400).json({ message: err.message || "Failed to create product" });
  }
};

// ─────────────────────────────────────────────────────────────
// READ
// ─────────────────────────────────────────────────────────────

/** Get all products with pagination */
const getAllClothes = async (req, res) => {
  const startTime = Date.now();
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;

    console.log(`[FETCH] Page: ${page}, Limit: ${limit}`);
    
    // Run both queries in parallel for faster execution
    const [clothes, total] = await Promise.all([
      Cloth.find()
        .sort({ createdAt: -1 })
        .limit(limit)
        .skip(skip)
        .lean(), // Use lean() for faster responses (returns plain objects)
      Cloth.countDocuments()
    ]);

    const normalizedClothes = clothes.map((cloth) => normalizeProduct(cloth, req));
    
    const duration = Date.now() - startTime;
    
    console.log(`[FETCH] ✅ Retrieved ${clothes.length} of ${total} products in ${duration}ms`);
    
    res.json({
      data: normalizedClothes,
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (err) {
    const duration = Date.now() - startTime;
    console.error(`[FETCH ERROR] Failed after ${duration}ms:`, err.message);
    res.status(500).json({ message: err.message });
  }
};

/**
 * Get latest 4 products for home page
 * Optimized for speed - returns only essential fields
 */
const getLatestProducts = async (req, res) => {
  const startTime = Date.now();
  try {
    console.log("[LATEST] Fetching latest 4 products...");
    
    const clothes = await Cloth.find()
      .sort({ createdAt: -1 })
      .limit(4)
      .lean() // Returns plain JS objects, not Mongoose documents
      .select("name price description image sizes createdAt discount _id");
    
    const duration = Date.now() - startTime;
    console.log(`[LATEST] ✅ Retrieved ${clothes.length} latest products in ${duration}ms`);
    
    res.json({
      data: clothes.map(normalizeProduct),
      count: clothes.length
    });
  } catch (err) {
    const duration = Date.now() - startTime;
    console.error(`[LATEST ERROR] Failed after ${duration}ms:`, err.message);
    res.status(500).json({ message: err.message });
  }
};

/** Get single product by ID */
const getClothById = async (req, res) => {
  try {
    const cloth = await Cloth.findById(req.params.id)
      .lean() // Optimize: return plain object for read-only operations
      .select('name subtitle price description image imageUrl imagePath imageMode imagePreset images colors sizeGuide details fabricCare shippingReturns sizes stock quantity category brand gender productId ratingAverage reviewCount isActive discount _id');
    if (!cloth) return res.status(404).json({ message: "Product not found" });
    res.json(normalizeProduct(cloth, req));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * Get all out-of-stock products
 * These are still visible to customers (with "Out of Stock" label)
 */
const getOutOfStockProducts = async (req, res) => {
  try {
    const items = await Cloth.find({ $or: [{ stock: 0 }, { isOutOfStock: true }] })
      .lean() // Returns plain JS objects, not Mongoose documents
      .select('name price description image productId'); // Select only needed fields
    res.json(items.map((item) => normalizeProduct(item, req)));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * Get low-stock alert products (stock < 5)
 * Admin receives this as a warning in the dashboard
 */
const getLowStockAlerts = async (req, res) => {
  try {
    const items = await Cloth.find({
      $expr: {
        $lte: [
          {
            $ifNull: ["$quantity", "$stock"],
          },
          LOW_STOCK_THRESHOLD,
        ],
      },
    })
      .sort({ quantity: 1, stock: 1 })
      .lean() // Returns plain JS objects, not Mongoose documents
      .select('name price stock quantity category productId image'); // Select only needed fields
    res.json({
      threshold: LOW_STOCK_THRESHOLD,
      count: items.length,
      data: items.map((item) => normalizeProduct(item, req)),
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * Get top-selling products sorted by totalSold
 * Shown as special section in admin dashboard
 */
const getTopSellers = async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const items = await Cloth.find({ totalSold: { $gt: 0 } })
      .sort({ totalSold: -1 })
      .limit(limit)
      .lean() // Returns plain JS objects, not Mongoose documents
      .select('name price description image productId totalSold'); // Select only needed fields
    res.json(items.map((item) => normalizeProduct(item, req)));
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

/**
 * Inventory in/out report (month-wise)
 * Returns: [{ month: "Jan 2024", added: 20, sold: 15, remaining: 5 }]
 */
const getInventoryReport = async (req, res) => {
  try {
    // Use aggregation pipeline for better performance instead of fetching all documents
    const products = await Cloth.find()
      .lean() // Returns plain objects
      .select('price stock quantity isOutOfStock totalSold'); // Select only needed fields
    const getQty = (product) => product.quantity ?? product.stock ?? 0;
    const totalStockValue = products.reduce((a, p) => a + ((p.price || 0) * getQty(p)), 0);
    const report = {
      totalProducts: products.length,
      totalStock: products.reduce((a, p) => a + getQty(p), 0),
      totalStockValue,
      totalSold: products.reduce((a, p) => a + (p.totalSold || 0), 0),
      outOfStockCount: products.filter((p) => getQty(p) === 0 || p.isOutOfStock).length,
      lowStockCount: products.filter((p) => getQty(p) <= LOW_STOCK_THRESHOLD).length,
      topSellers: products.sort((a, b) => b.totalSold - a.totalSold).slice(0, 5),
    };
    res.json(report);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// UPDATE
// ─────────────────────────────────────────────────────────────

/** Update product details */
const updateCloth = async (req, res) => {
  try {
    console.log("[UPDATE] Updating product:", req.params.id);
    const existing = await Cloth.findById(req.params.id);
    if (!existing) {
      console.log("[✗ UPDATE] Product not found:", req.params.id);
      return res.status(404).json({ message: "Product not found" });
    }

    const updatePayload = { ...req.body };

    if (req.file) {
      const imagePath = `/uploads/products/${req.file.filename}`;
      const imageUrl = `${req.protocol}://${req.get("host")}${imagePath}`;
      const imageMode = updatePayload.imageMode === "cropped" ? "cropped" : "original";
      const imagePreset = typeof updatePayload.imagePreset === "string" && updatePayload.imagePreset.trim()
        ? updatePayload.imagePreset.trim()
        : (imageMode === "cropped" ? "1200x1500" : "original");

      updatePayload.image = imageUrl;
      updatePayload.imageUrl = imageUrl;
      updatePayload.imagePath = imagePath;
      updatePayload.imageMode = imageMode;
      updatePayload.imagePreset = imagePreset;
    }

    if (updatePayload.imageUrl && !updatePayload.image) {
      updatePayload.image = updatePayload.imageUrl;
    }

    if (updatePayload.image) {
      updatePayload.imageUrl = updatePayload.image;
    }

    if (updatePayload.imageMode !== undefined) {
      updatePayload.imageMode = updatePayload.imageMode === "cropped" ? "cropped" : "original";
    }

    if (updatePayload.imagePreset !== undefined && typeof updatePayload.imagePreset === "string") {
      updatePayload.imagePreset = updatePayload.imagePreset.trim() || "original";
    }

    const mergedPayload = {
      ...existing.toObject(),
      ...updatePayload,
    };

    const validation = await validateProductPayload({
      body: mergedPayload,
      isUpdate: true,
      currentId: req.params.id,
    });
    if (!validation.ok) {
      return res.status(400).json({ message: validation.message });
    }

    // Auto-set isOutOfStock based on stock
    if (validation.data.stock !== undefined || validation.data.quantity !== undefined) {
      const effectiveQty =
        validation.data.quantity !== undefined
          ? parseInt(validation.data.quantity, 10)
          : parseInt(validation.data.stock, 10);
      validation.data.quantity = effectiveQty;
      validation.data.stock = effectiveQty;
      validation.data.isOutOfStock = effectiveQty <= 0;
    }

    const updated = await Cloth.findByIdAndUpdate(req.params.id, validation.data, { new: true, runValidators: true });
    console.log("[✓ UPDATE] Product updated successfully:", updated._id, updated.name);
    res.json(normalizeProduct(updated, req));
  } catch (err) {
    console.error("[✗ UPDATE] Error:", err.message);
    if (err.name === "ValidationError") {
      const messages = Object.values(err.errors).map(e => e.message);
      return res.status(400).json({ message: messages.join(", ") });
    }
    res.status(400).json({ message: err.message || "Failed to update product" });
  }
};

/** Upload product image (multer) */
const uploadProductImage = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: "Image file is required",
      });
    }

    const imagePath = `/uploads/products/${req.file.filename}`;
    const imageUrl = `${req.protocol}://${req.get("host")}${imagePath}`;
    const imageMode = req.body.imageMode === "cropped" ? "cropped" : "original";
    const imagePreset = typeof req.body.imagePreset === "string" && req.body.imagePreset.trim()
      ? req.body.imagePreset.trim()
      : (imageMode === "cropped" ? "1200x1500" : "original");

    if (imageMode === "cropped") {
      const allowedPresets = new Set(["1000x1000", "1200x1500", "1200x900", "600x750"]);
      if (!allowedPresets.has(imagePreset)) {
        return res.status(400).json({
          success: false,
          message: "Invalid crop preset",
        });
      }
    }

    return res.status(201).json({
      success: true,
      message: "Image uploaded successfully",
      data: {
        filename: req.file.filename,
        imagePath,
        imageUrl,
        imageMode,
        imagePreset,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message || "Failed to upload image",
    });
  }
};

/** Update only stock quantity */
const updateStock = async (req, res) => {
  try {
    const quantity = parseInt(req.body.quantity ?? req.body.stock, 10);
    if (Number.isNaN(quantity) || quantity < 0) {
      return res.status(400).json({ message: "Valid quantity is required" });
    }
    const updated = await Cloth.findByIdAndUpdate(
      req.params.id,
      { stock: quantity, quantity, isOutOfStock: quantity <= 0 },
      { new: true }
    );
    if (!updated) return res.status(404).json({ message: "Product not found" });
    res.json(normalizeProduct(updated, req));
  } catch (err) {
    res.status(400).json({ message: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// DELETE
// ─────────────────────────────────────────────────────────────

/** Delete a product */
const deleteCloth = async (req, res) => {
  try {
    console.log("[DELETE] Deleting product:", req.params.id);
    const deleted = await Cloth.findByIdAndDelete(req.params.id);
    if (!deleted) {
      console.log("[✗ DELETE] Product not found:", req.params.id);
      return res.status(404).json({ message: "Product not found" });
    }
    console.log("[✓ DELETE] Product deleted successfully:", deleted._id, deleted.name);
    res.json({ message: "Product deleted successfully" });
  } catch (err) {
    console.error("[✗ DELETE] Error:", err.message);
    res.status(500).json({ message: err.message });
  }
};

module.exports = {
  getAllClothes,
  getLatestProducts,
  getClothById,
  createCloth,
  updateCloth,
  updateStock,
  deleteCloth,
  getOutOfStockProducts,
  getLowStockAlerts,
  getTopSellers,
  getInventoryReport,
  uploadProductImage,
};
