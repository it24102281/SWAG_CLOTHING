// controllers/offerController.js
// MVC Layer: Controller – Handles Offers & Promotions Management

const Offer = require("../models/Offer");
const Cloth = require("../models/Cloth");
const Inventory = require("../models/Inventory");

const normalizeDiscountType = (value = "PERCENTAGE") => {
  const normalized = String(value || "").trim().toUpperCase();
  if (normalized === "FIXED" || normalized === "FLAT") {
    return "FLAT";
  }
  return "PERCENTAGE";
};

const escapeRegex = (value) => String(value || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const toSafeArray = (value) => (Array.isArray(value) ? value.filter(Boolean) : []);

const normalizeOfferType = (value = "SPECIFIC") => {
  const normalized = String(value || "").trim().toUpperCase().replace(/\s+/g, "_");
  if (normalized === "SPECIFIC_ITEM") {
    return "SPECIFIC";
  }
  if (normalized === "ALL_ITEMS") {
    return "ALL";
  }
  if (["SPECIFIC", "ALL", "BUY_X_GET_Y", "THRESHOLD"].includes(normalized)) {
    return normalized;
  }
  return "SPECIFIC";
};

const normalizeOfferPayload = (body = {}) => {
  const linkedProducts = body.linkedProducts || body.targetProductIds || body.applicableProducts || body.productIds || [];
  const defaultEndDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  return {
    ...body,
    name: body.name || body.title || "Untitled Offer",
    title: body.title || body.name || "Untitled Offer",
    description: body.description || "",
    offerType: normalizeOfferType(body.offerType || body.type),
    type: normalizeOfferType(body.offerType || body.type),
    discountType: normalizeDiscountType(body.discountType),
    discountValue: Number(body.discountValue || 0),
    promoCode: body.promoCode || "",
    startDate: body.startDate || body.createdAt || new Date(),
    endDate: body.endDate || body.expiryDate || body.validUntil || defaultEndDate,
    isActive: body.isActive !== undefined ? Boolean(body.isActive) : body.active !== undefined ? Boolean(body.active) : true,
    targetProductIds: Array.isArray(linkedProducts) ? linkedProducts : [],
    linkedProducts: Array.isArray(linkedProducts) ? linkedProducts : [],
    buyXQuantity: Number(body.buyXQuantity || body.buyQuantity || 0),
    getYQuantity: Number(body.getYQuantity || body.getQuantity || 0),
    buyQuantity: Number(body.buyXQuantity || body.buyQuantity || 0),
    getQuantity: Number(body.getYQuantity || body.getQuantity || 0),
    thresholdAmount: Number(body.thresholdAmount || body.minimumAmount || 0),
  };
};

const normalizeIdList = (value) => {
  if (!Array.isArray(value)) {
    return [];
  }

  return Array.from(
    new Set(
      value
        .filter(Boolean)
        .map((item) => String(item))
    )
  );
};

const getStartOfDay = (date) => {
  const normalized = new Date(date);
  normalized.setHours(0, 0, 0, 0);
  return normalized;
};

const getEndOfDay = (date) => {
  const normalized = new Date(date);
  normalized.setHours(23, 59, 59, 999);
  return normalized;
};

const parseLocalDateInput = (value) => {
  if (!value) {
    return null;
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : new Date(value);
  }

  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value.trim())) {
    const [year, month, day] = value.trim().split("-").map(Number);
    const parsed = new Date(year, month - 1, day);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

const resolveOfferLifecycle = ({ isActive, startDate, endDate }) => {
  const now = new Date();
  const start = startDate ? getStartOfDay(startDate) : null;
  const end = endDate ? getEndOfDay(endDate) : null;

  if (!isActive) {
    return "INACTIVE";
  }
  if (start && now < start) {
    return "SCHEDULED";
  }
  if (end && now > end) {
    return "EXPIRED";
  }
  return "ACTIVE";
};

const validateOfferDates = (payload) => {
  const today = getStartOfDay(new Date());
  const startSource = payload.startDate || payload.createdAt;
  const endSource = payload.endDate || payload.expiryDate || payload.validUntil;

  if (!startSource) {
    return { valid: false, message: "Start date is required" };
  }

  if (!endSource) {
    return { valid: false, message: "End date is required" };
  }

  const parsedStart = parseLocalDateInput(startSource);
  const parsedEnd = parseLocalDateInput(endSource);

  if (!parsedStart || !parsedEnd) {
    return { valid: false, message: "Start date and end date must be valid dates" };
  }

  const startDate = getStartOfDay(parsedStart);
  const endDate = getEndOfDay(parsedEnd);

  if (startDate < today || getStartOfDay(parsedEnd) < today) {
    return { valid: false, message: "Past dates are not allowed" };
  }

  if (endDate < startDate) {
    return { valid: false, message: "End date cannot be earlier than start date" };
  }

  return { valid: true, startDate, endDate };
};

const calculateDiscountedPrice = (originalPrice, discountType, discountValue) => {
  const price = Number(originalPrice || 0);
  const discount = Math.max(Number(discountValue || 0), 0);
  if (normalizeDiscountType(discountType) === "FLAT") {
    return Math.max(price - discount, 0);
  }
  return Math.max(price - (price * discount) / 100, 0);
};

const normalizeLinkedProductIds = (value) =>
  Array.from(
    new Set(
      toSafeArray(value).map((entry) => String(entry))
    )
  );

const validateOfferBusinessRules = async (payload, options = {}) => {
  const { excludeId = null } = options;
  const type = normalizeOfferType(payload.offerType || payload.type);
  const linkedProducts = normalizeLinkedProductIds(payload.linkedProducts || payload.targetProductIds);

  if (type === "SPECIFIC" && linkedProducts.length === 0) {
    return "SPECIFIC offer must include at least one linked product.";
  }

  if (type === "ALL" && linkedProducts.length > 0) {
    return "ALL offers cannot have linked products.";
  }

  if (type === "THRESHOLD" && !(Number(payload.thresholdAmount) > 0)) {
    return "THRESHOLD offer must include a valid thresholdAmount.";
  }

  if (type === "BUY_X_GET_Y") {
    if (!(Number(payload.buyXQuantity) > 0) || !(Number(payload.getYQuantity) > 0)) {
      return "BUY_X_GET_Y offer requires buyXQuantity and getYQuantity greater than 0.";
    }
  }

  if (payload.isActive) {
    const baseQuery = {
      isActive: true,
      ...(excludeId ? { _id: { $ne: excludeId } } : {}),
    };

    const activeAllOffer = await Offer.findOne({ ...baseQuery, offerType: "ALL" }).lean();
    if (type !== "ALL" && activeAllOffer) {
      return "Cannot activate this offer while an ALL offer is active.";
    }

    if (type === "ALL") {
      const hasOtherActiveOffer = await Offer.findOne({ ...baseQuery, offerType: { $ne: "ALL" } }).lean();
      if (hasOtherActiveOffer) {
        return "Cannot activate ALL offer while other active offers exist.";
      }
    }

    if (type === "SPECIFIC" && linkedProducts.length > 0) {
      const conflictingSpecificOffer = await Offer.findOne({
        ...baseQuery,
        offerType: "SPECIFIC",
        linkedProducts: { $in: linkedProducts },
      }).lean();

      if (conflictingSpecificOffer) {
        return "One or more selected products are already used in another active SPECIFIC offer.";
      }
    }
  }

  return null;
};

// ─────────────────────────────────────────────────────────────
// BUSINESS RULE VALIDATION
// ─────────────────────────────────────────────────────────────

/**
 * Validates mutual exclusion rules for offer types:
 * - ALL_ITEMS cannot coexist with any other active offer
 * - THRESHOLD and BUY_X_GET_Y can coexist
 * - But if THRESHOLD is being added, ALL_ITEMS must be off
 */
const checkOfferConflicts = async (newType, excludeId = null) => {
  const query = { isActive: true };
  if (excludeId) query._id = { $ne: excludeId };

  const activeOffers = await Offer.find(query);
  const activeTypes = activeOffers.map((o) => o.type);

  if (newType === "ALL_ITEMS" && activeTypes.length > 0) {
    return "Cannot activate ALL_ITEMS while other offers are active. Deactivate all others first.";
  }

  if (activeTypes.includes("ALL_ITEMS") && newType !== "ALL_ITEMS") {
    return "Cannot add other offers while ALL_ITEMS offer is active. Deactivate it first.";
  }

  return null; // no conflict
};

// ─────────────────────────────────────────────────────────────
// CREATE
// ─────────────────────────────────────────────────────────────

/**
 * Create a new offer with conflict validation
 * Enforces the 4-type mutual exclusion rules
 */
const createOffer = async (req, res) => {
  try {
    const normalizedPayload = normalizeOfferPayload(req.body);
    const dateValidation = validateOfferDates(normalizedPayload);
    if (!dateValidation.valid) {
      return res.status(400).json({ error: dateValidation.message });
    }
    normalizedPayload.startDate = dateValidation.startDate;
    normalizedPayload.endDate = dateValidation.endDate;

    const validationError = await validateOfferBusinessRules(normalizedPayload);
    if (validationError) return res.status(400).json({ error: validationError });

    const offer = new Offer(normalizedPayload);
    await offer.save();

    // Update products with the discount value
    const discountValue = Number(offer.discountValue || 0);
    const linkedProducts = Array.isArray(offer.linkedProducts) ? offer.linkedProducts : [];
    
    if (linkedProducts.length > 0) {
      await Cloth.updateMany(
        { _id: { $in: linkedProducts } },
        { $set: { discount: discountValue } }
      );
    }

    res.status(201).json({ success: true, data: offer });
  } catch (err) {
    res.status(400).json({ error: "Failed to create offer", details: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// READ
// ─────────────────────────────────────────────────────────────

/**
 * Get all offers with active/expired status
 * Automatically marks expired offers based on endDate
 */
const getAllOffers = async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const skip = (page - 1) * limit;
    
    const [offers, total] = await Promise.all([
      Offer.find()
        .sort({ createdAt: -1 })
        .limit(limit)
        .skip(skip)
        .populate("linkedProducts", "name productId price image category isActive")
        .lean(),
      Offer.countDocuments()
    ]);
    const now = new Date();

    // Attach isExpired flag without modifying DB on every GET
    const enriched = offers.map((offer) => {
      const linkedProducts = toSafeArray(offer.linkedProducts || offer.targetProductIds);
      const lifecycleStatus = resolveOfferLifecycle({
        isActive: Boolean(offer.isActive),
        startDate: offer.startDate,
        endDate: offer.endDate,
      });

      return {
        ...offer,
        isExpired: new Date(offer.endDate) < now,
        lifecycleStatus,
        displayStatus: lifecycleStatus,
        offerType: normalizeOfferType(offer.offerType || offer.type),
        type: normalizeOfferType(offer.offerType || offer.type),
        name: offer.name || offer.title || "Untitled Offer",
        title: offer.title || offer.name || "Untitled Offer",
        linkedProducts,
        targetProductIds: linkedProducts,
      };
    });

    res.json({
      success: true,
      offers: enriched,
      data: enriched,
      pagination: {
        total,
        page,
        limit,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch offers" });
  }
};

/** Get active offers only */
const getActiveOffers = async (req, res) => {
  try {
    const now = new Date();
    const dayStart = new Date(now);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(now);
    dayEnd.setHours(23, 59, 59, 999);

    const offers = await Offer.find({
      isActive: true,
      $and: [
        {
          $or: [
            { startDate: { $exists: false } },
            { startDate: null },
            { startDate: { $lte: dayEnd } },
          ],
        },
        {
          $or: [
            { endDate: { $exists: false } },
            { endDate: null },
            { endDate: { $gte: dayStart } },
          ],
        },
      ],
    })
      .populate("linkedProducts", "name productId price image category isActive")
      .lean();

    res.json({
      success: true,
      offers: offers.map((offer) => ({
        ...offer,
        offerType: normalizeOfferType(offer.offerType || offer.type),
        type: normalizeOfferType(offer.offerType || offer.type),
        name: offer.name || offer.title || "Untitled Offer",
        title: offer.title || offer.name || "Untitled Offer",
        linkedProducts: toSafeArray(offer.linkedProducts || offer.targetProductIds),
      })),
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch active offers" });
  }
};

/**
 * Public customer offers feed
 * Returns only active, date-valid offers with linked active products.
 */
const getPublicOffers = async (req, res) => {
  try {
    const now = new Date();
    const dayStart = new Date(now);
    dayStart.setHours(0, 0, 0, 0);
    const dayEnd = new Date(now);
    dayEnd.setHours(23, 59, 59, 999);

    const activeOffers = await Offer.find({
      isActive: true,
      $and: [
        {
          $or: [
            { startDate: { $exists: false } },
            { startDate: null },
            { startDate: { $lte: dayEnd } },
          ],
        },
        {
          $or: [
            { endDate: { $exists: false } },
            { endDate: null },
            { endDate: { $gte: dayStart } },
          ],
        },
      ],
    })
      .populate("linkedProducts", "name productId price image images category isActive stock quantity")
      .populate("targetProductIds", "name productId price image images category isActive stock quantity")
      .lean();

    const mappedOffers = activeOffers.map((offer) => {
      const normalizedType = normalizeOfferType(offer.offerType || offer.type);

      const mergedLinkedEntries = toSafeArray([
        ...toSafeArray(offer.linkedProducts),
        ...toSafeArray(offer.targetProductIds),
      ]);

      const linkedProductDocs = mergedLinkedEntries.filter((entry) => entry && typeof entry === "object" && (entry._id || entry.productId));
      const linkedProductObjectIds = mergedLinkedEntries
        .filter((entry) => entry && typeof entry !== "object")
        .map((entry) => String(entry));

      let hydratedFallbackProducts = [];
      if (linkedProductObjectIds.length > 0) {
        hydratedFallbackProducts = [];
      }

      const linkedProducts = normalizedType === "SPECIFIC"
        ? [...linkedProductDocs, ...hydratedFallbackProducts]
            .filter((product) => product && product.isActive !== false)
            .map((product) => {
              const originalPrice = Number(product.price || 0);
              const discountedPrice = calculateDiscountedPrice(originalPrice, offer.discountType, offer.discountValue);
              const imageFromGallery = Array.isArray(product.images) ? product.images.find((entry) => entry?.url)?.url : "";
              return {
                _id: product._id,
                productId: product.productId || String(product._id),
                name: product.name || "",
                category: product.category || "",
                image: product.image || imageFromGallery || "",
                originalPrice,
                discountedPrice,
              };
            })
        : [];

      return {
        _id: offer._id,
        name: offer.name || offer.title || "Untitled Offer",
        description: offer.description || "",
        offerType: normalizedType,
        discountType: normalizeDiscountType(offer.discountType),
        discountValue: Number(offer.discountValue || 0),
        linkedProducts,
        thresholdAmount: Number(offer.thresholdAmount || 0),
        buyXQuantity: Number(offer.buyXQuantity || offer.buyQuantity || 0),
        getYQuantity: Number(offer.getYQuantity || offer.getQuantity || 0),
        startDate: offer.startDate,
        endDate: offer.endDate,
        isActive: Boolean(offer.isActive),
      };
    });

    const unresolvedProductIds = Array.from(
      new Set(
        mappedOffers
          .filter((offer) => offer.offerType === "SPECIFIC")
          .flatMap((offer, index) => {
            const sourceOffer = activeOffers[index];
            const mergedLinkedEntries = toSafeArray([
              ...toSafeArray(sourceOffer.linkedProducts),
              ...toSafeArray(sourceOffer.targetProductIds),
            ]);

            return mergedLinkedEntries
              .filter((entry) => entry && typeof entry !== "object")
              .map((entry) => String(entry));
          })
      )
    );

    if (unresolvedProductIds.length > 0) {
      const fallbackProducts = await Cloth.find({
        _id: { $in: unresolvedProductIds },
        isActive: true,
      })
        .select("_id productId name category price image images isActive")
        .lean();

      const fallbackProductMap = new Map(fallbackProducts.map((product) => [String(product._id), product]));

      mappedOffers.forEach((offer, index) => {
        if (offer.offerType !== "SPECIFIC") {
          return;
        }

        const sourceOffer = activeOffers[index];
        const mergedLinkedEntries = toSafeArray([
          ...toSafeArray(sourceOffer.linkedProducts),
          ...toSafeArray(sourceOffer.targetProductIds),
        ]);

        const missingResolved = mergedLinkedEntries
          .filter((entry) => entry && typeof entry !== "object")
          .map((entry) => fallbackProductMap.get(String(entry)))
          .filter(Boolean)
          .map((product) => {
            const originalPrice = Number(product.price || 0);
            const discountedPrice = calculateDiscountedPrice(originalPrice, offer.discountType, offer.discountValue);
            const imageFromGallery = Array.isArray(product.images) ? product.images.find((entry) => entry?.url)?.url : "";
            return {
              _id: product._id,
              productId: product.productId || String(product._id),
              name: product.name || "",
              category: product.category || "",
              image: product.image || imageFromGallery || "",
              originalPrice,
              discountedPrice,
            };
          });

        const mergedProducts = [...offer.linkedProducts, ...missingResolved];
        offer.linkedProducts = Array.from(
          new Map(
            mergedProducts.map((product) => [String(product._id), product])
          ).values()
        );
      });
    }

    const dedupedOffers = mappedOffers.map((offer) => {
      if (offer.offerType !== "SPECIFIC") {
        return offer;
      }

      const dedupedLinkedProducts = Array.from(
        new Map(
          toSafeArray(offer.linkedProducts).map((product) => [String(product._id || product.productId), product])
        ).values()
      );

      return {
        ...offer,
        linkedProducts: dedupedLinkedProducts,
      };
    });

    const globalOffers = Array.from(
      new Map(
        dedupedOffers
          .filter((offer) => offer.offerType !== "SPECIFIC")
          .map((offer) => [String(offer._id), offer])
      ).values()
    );

    const productOffers = dedupedOffers
      .filter((offer) => offer.offerType === "SPECIFIC")
      .map((offer) => ({
        ...offer,
        linkedProducts: Array.from(
          new Map(
            toSafeArray(offer.linkedProducts).map((product) => [
              `${String(offer._id)}-${String(product._id || product.productId)}`,
              product,
            ])
          ).values()
        ),
      }));

    return res.json({
      success: true,
      globalOffers,
      productOffers,
      offers: dedupedOffers,
      data: {
        globalOffers,
        productOffers,
      },
    });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: "Failed to fetch public offers",
      details: err.message,
    });
  }
};

/**
 * Admin: search inventory products for offer linking.
 * Searches by productId, sku, name, or category and returns one row per product.
 */
const searchOfferProducts = async (req, res) => {
  try {
    const query = String(req.query.q || "").trim();
    const regex = query ? new RegExp(escapeRegex(query), "i") : null;
    const exactObjectIdMatch = query ? /^[a-fA-F0-9]{24}$/.test(query) : false;

    const clothQuery = regex
      ? {
          $or: [
            { productId: regex },
            { name: regex },
            { category: regex },
            { categories: regex },
            ...(exactObjectIdMatch ? [{ _id: query }] : []),
          ],
        }
      : {};

    const matchedClothes = await Cloth.find(clothQuery)
      .select("_id productId name category price image images isActive stock quantity")
      .lean();

    const clothIdMap = new Map(matchedClothes.map((item) => [String(item._id), item]));
    const clothIds = Array.from(clothIdMap.keys());

    const inventoryQuery = regex
      ? {
          $or: [
            { sku: regex },
            ...(exactObjectIdMatch ? [{ productId: query }] : []),
            ...(clothIds.length ? [{ productId: { $in: clothIds } }] : []),
          ],
        }
      : {};

    const inventoryDocs = await Inventory.find(inventoryQuery)
      .populate("productId")
      .lean();

    const grouped = new Map();

    const pushProduct = (inventoryDoc) => {
      const product = inventoryDoc.productId;
      if (!product) {
        return;
      }

      const key = String(product._id);
      const existing = grouped.get(key) || {
        _id: product._id,
        productId: product.productId || String(product._id),
        sku: inventoryDoc.sku || "",
        name: product.name || "",
        image:
          product.image ||
          (Array.isArray(product.images) && product.images[0]?.url) ||
          "",
        category: product.category || "",
        price: Number(product.price || 0),
        stock: 0,
        isActive: product.isActive !== false,
        skus: [],
      };

      existing.stock += Number(inventoryDoc.quantity ?? inventoryDoc.stock ?? 0);
      if (inventoryDoc.sku && !existing.skus.includes(inventoryDoc.sku)) {
        existing.skus.push(inventoryDoc.sku);
      }
      if (!existing.sku && inventoryDoc.sku) {
        existing.sku = inventoryDoc.sku;
      }
      grouped.set(key, existing);
    };

    inventoryDocs.forEach(pushProduct);

    // If a searched product has no inventory rows yet, fallback to cloth stock/quantity.
    matchedClothes.forEach((product) => {
      const key = String(product._id);
      if (!grouped.has(key)) {
        grouped.set(key, {
          _id: product._id,
          productId: product.productId || String(product._id),
          sku: "",
          name: product.name || "",
          image: product.image || (Array.isArray(product.images) && product.images[0]?.url) || "",
          category: product.category || "",
          price: Number(product.price || 0),
          stock: Number(product.quantity ?? product.stock ?? 0),
          isActive: product.isActive !== false,
          skus: [],
        });
      }
    });

    const results = Array.from(grouped.values()).sort((left, right) =>
      String(left.name).localeCompare(String(right.name))
    );

    return res.json({ success: true, data: results });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: "Failed to search offer products",
      details: err.message,
    });
  }
};

/**
 * Get single offer by id with linked products populated.
 */
const getOfferById = async (req, res) => {
  try {
    const offer = await Offer.findById(req.params.id)
      .populate("linkedProducts")
      .populate("targetProductIds");

    if (!offer) {
      return res.status(404).json({ success: false, error: "Offer not found" });
    }

    return res.json({ success: true, data: offer });
  } catch (err) {
    return res.status(500).json({
      success: false,
      error: "Failed to fetch offer",
      details: err.message,
    });
  }
};

/**
 * Validate a promo code at checkout
 * Returns discount amount or % based on cart total
 */
const validatePromoCode = async (req, res) => {
  try {
    const { promoCode, cartTotal } = req.body;
    const now = new Date();

    const offer = await Offer.findOne({
      promoCode: promoCode.toUpperCase(),
      isActive: true,
      endDate: { $gte: now },
    });

    if (!offer) {
      return res.status(404).json({ valid: false, message: "Invalid or expired promo code" });
    }

    let discountAmount = 0;

    if (normalizeOfferType(offer.offerType || offer.type) === "THRESHOLD") {
      if (cartTotal < offer.thresholdAmount) {
        return res.json({
          valid: false,
          message: `Promo requires minimum purchase of $${offer.thresholdAmount}`,
        });
      }
    }

    if (normalizeDiscountType(offer.discountType) === "FLAT") {
      discountAmount = offer.discountValue;
    } else {
      discountAmount = (cartTotal * offer.discountValue) / 100;
    }

    res.json({
      valid: true,
      offer,
      discountAmount: discountAmount.toFixed(2),
      finalTotal: (cartTotal - discountAmount).toFixed(2),
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to validate promo code" });
  }
};

/**
 * Offer report: monthly/yearly offer usage
 */
const getOfferReport = async (req, res) => {
  try {
    const offers = await Offer.find().sort({ createdAt: -1 });
    const now = new Date();

    const report = {
      totalOffers: offers.length,
      activeOffers: offers.filter((o) => o.isActive && new Date(o.endDate) >= now).length,
      expiredOffers: offers.filter((o) => new Date(o.endDate) < now).length,
      byType: {
        SPECIFIC: offers.filter((o) => normalizeOfferType(o.offerType || o.type) === "SPECIFIC").length,
        ALL: offers.filter((o) => normalizeOfferType(o.offerType || o.type) === "ALL").length,
        BUY_X_GET_Y: offers.filter((o) => normalizeOfferType(o.offerType || o.type) === "BUY_X_GET_Y").length,
        THRESHOLD: offers.filter((o) => normalizeOfferType(o.offerType || o.type) === "THRESHOLD").length,
      },
      offers,
    };

    res.json(report);
  } catch (err) {
    res.status(500).json({ error: "Failed to generate offer report" });
  }
};

/**
 * Get monthly offer performance report
 * Returns offer creation and activity by month
 */
const getMonthlyOfferReport = async (req, res) => {
  try {
    const offers = await Offer.find().sort({ createdAt: 1 });
    const monthlyData = {};

    // Group offers by month
    offers.forEach(offer => {
      const date = new Date(offer.createdAt);
      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      
      if (!monthlyData[monthKey]) {
        monthlyData[monthKey] = { 
          month: monthKey, 
          created: 0, 
          active: 0,
          total: 0
        };
      }
      monthlyData[monthKey].created++;
      if (offer.isActive) monthlyData[monthKey].active++;
      monthlyData[monthKey].total = Object.values(monthlyData).reduce((sum, m) => sum + m.created, 0);
    });

    const result = Object.values(monthlyData).slice(-12); // Last 12 months
    res.json(result);
  } catch (err) {
    res.status(500).json({ error: "Failed to generate monthly report" });
  }
};

// ─────────────────────────────────────────────────────────────
// UPDATE
// ─────────────────────────────────────────────────────────────

/**
 * Update an offer (edit discount, extend validity, toggle active)
 * Re-validates conflict rules if type or isActive changes
 */
const updateOffer = async (req, res) => {
  try {
    const normalizedPayload = normalizeOfferPayload(req.body);
    const dateValidation = validateOfferDates(normalizedPayload);
    if (!dateValidation.valid) {
      return res.status(400).json({ error: dateValidation.message });
    }
    normalizedPayload.startDate = dateValidation.startDate;
    normalizedPayload.endDate = dateValidation.endDate;

    const currentOffer = await Offer.findById(req.params.id).lean();

    if (!currentOffer) {
      return res.status(404).json({ error: "Offer not found" });
    }

    const currentLinkedProducts = normalizeIdList(currentOffer.linkedProducts || currentOffer.targetProductIds || []);
    const explicitLinkedProducts = normalizeIdList(normalizedPayload.linkedProducts);
    const addLinkedProducts = normalizeIdList(req.body.addLinkedProducts || req.body.addTargetProductIds);
    const removeLinkedProducts = normalizeIdList(req.body.removeLinkedProducts || req.body.removeTargetProductIds);

    let nextLinkedProducts = explicitLinkedProducts.length > 0 || Array.isArray(req.body.linkedProducts) || Array.isArray(req.body.targetProductIds)
      ? explicitLinkedProducts
      : currentLinkedProducts;

    if (addLinkedProducts.length > 0) {
      nextLinkedProducts = Array.from(new Set([...nextLinkedProducts, ...addLinkedProducts]));
    }

    if (removeLinkedProducts.length > 0) {
      const removeSet = new Set(removeLinkedProducts);
      nextLinkedProducts = nextLinkedProducts.filter((productId) => !removeSet.has(String(productId)));
    }

    normalizedPayload.linkedProducts = nextLinkedProducts;
    normalizedPayload.targetProductIds = nextLinkedProducts;
    normalizedPayload.offerType = normalizeOfferType(normalizedPayload.offerType || normalizedPayload.type || currentOffer.offerType || currentOffer.type);
    normalizedPayload.type = normalizedPayload.offerType;

    const validationError = await validateOfferBusinessRules(normalizedPayload, { excludeId: req.params.id });
    if (validationError) {
      return res.status(400).json({ error: validationError });
    }

    const offer = await Offer.findByIdAndUpdate(req.params.id, normalizedPayload, { new: true, runValidators: true });
    
    // Update products with the new discount values
    const discountValue = Number(offer.discountValue || 0);
    const newLinkedProducts = normalizeIdList(offer.linkedProducts || offer.targetProductIds || []);
    
    // Remove discount from products that are no longer in this offer
    const productsToRemoveDiscount = currentLinkedProducts.filter((id) => !newLinkedProducts.includes(String(id)));
    if (productsToRemoveDiscount.length > 0) {
      await Cloth.updateMany(
        { _id: { $in: productsToRemoveDiscount } },
        { $set: { discount: 0 } }
      );
    }
    
    // Add discount to new linked products
    if (newLinkedProducts.length > 0) {
      await Cloth.updateMany(
        { _id: { $in: newLinkedProducts } },
        { $set: { discount: discountValue } }
      );
    }
    
    res.json({ success: true, data: offer });
  } catch (err) {
    res.status(400).json({ error: "Failed to update offer" });
  }
};

// ─────────────────────────────────────────────────────────────
// DELETE
// ─────────────────────────────────────────────────────────────

/** Delete an expired or invalid offer */
const deleteOffer = async (req, res) => {
  try {
    const offer = await Offer.findByIdAndDelete(req.params.id);
    if (!offer) return res.status(404).json({ error: "Offer not found" });
    
    // Remove discount from all linked products
    const linkedProducts = Array.isArray(offer.linkedProducts) ? offer.linkedProducts : [];
    if (linkedProducts.length > 0) {
      await Cloth.updateMany(
        { _id: { $in: linkedProducts } },
        { $set: { discount: 0 } }
      );
    }
    
    res.json({ message: "Offer deleted successfully" });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete offer" });
  }
};

module.exports = {
  createOffer,
  getAllOffers,
  getActiveOffers,
  updateOffer,
  deleteOffer,
  validatePromoCode,
  getOfferReport,
  getMonthlyOfferReport,
  getPublicOffers,
  searchOfferProducts,
  getOfferById,
};
