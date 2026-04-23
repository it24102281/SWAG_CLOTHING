// controllers/categoryController.js
// MVC Layer: Controller – Handles Product Category Management

const Category = require("../models/Category");
const Cloth = require("../models/Cloth");

// ─────────────────────────────────────────────────────────────
// CREATE
// ─────────────────────────────────────────────────────────────

/**
 * Create a new category (admin only)
 */
const createCategory = async (req, res) => {
  try {
    const { name, slug, description, icon, image, parentCategory, color } = req.body;

    if (!name || !slug) {
      return res.status(400).json({ error: "Name and slug are required" });
    }

    // Check if slug already exists
    const existingCategory = await Category.findOne({ slug: slug.toLowerCase() });
    if (existingCategory) {
      return res.status(400).json({ error: "Slug already exists" });
    }

    // Get max displayOrder to place this new category at the end
    const lastCategory = await Category.findOne().sort({ displayOrder: -1 });
    const displayOrder = lastCategory ? lastCategory.displayOrder + 1 : 0;

    const category = new Category({
      name,
      slug: slug.toLowerCase(),
      description: description || "",
      icon: icon || "",
      image: image || "",
      parentCategory: parentCategory || null,
      displayOrder,
      color: color || "#000000",
    });

    await category.save();
    res.status(201).json(category);
  } catch (err) {
    res.status(400).json({ error: "Failed to create category", details: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// READ
// ─────────────────────────────────────────────────────────────

/**
 * Get all categories (public, for customers)
 * Optimized with single aggregation to avoid N+1 queries
 */
const getAllCategories = async (req, res) => {
  try {
    // Use aggregation to get categories with product counts in a single query
    const categoriesWithCounts = await Category.aggregate([
      { $match: { isActive: true } },
      {
        $lookup: {
          from: "cloths",
          localField: "_id",
          foreignField: "categoryId",
          as: "products"
        }
      },
      {
        $addFields: {
          productCount: { $size: "$products" }
        }
      },
      { $project: { products: 0 } }, // Remove the products array to reduce data
      { $sort: { displayOrder: 1 } }
    ]);

    res.json(categoriesWithCounts);
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch categories", details: err.message });
  }
};

/**
 * Get category by slug with all products in that category (public)
 */
const getCategoryWithProducts = async (req, res) => {
  try {
    const { slug } = req.params;

    const category = await Category.findOne({ slug: slug.toLowerCase(), isActive: true }).populate(
      "parentCategory",
      "name slug"
    );

    if (!category) {
      return res.status(404).json({ error: "Category not found" });
    }

    // Fetch all products in this category
    const products = await Cloth.find({ categoryId: category._id }).sort({ createdAt: -1 });

    res.json({
      category,
      products,
      productCount: products.length,
    });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch category", details: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// UPDATE
// ─────────────────────────────────────────────────────────────

/**
 * Update category (admin)
 */
const updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, slug, description, icon, image, parentCategory, color, isActive } = req.body;

    // If slug is being changed, check uniqueness
    if (slug) {
      const existingCategory = await Category.findOne({
        slug: slug.toLowerCase(),
        _id: { $ne: id },
      });
      if (existingCategory) {
        return res.status(400).json({ error: "Slug already exists" });
      }
    }

    const category = await Category.findByIdAndUpdate(
      id,
      {
        name,
        slug: slug ? slug.toLowerCase() : undefined,
        description,
        icon,
        image,
        parentCategory: parentCategory || null,
        color,
        isActive,
      },
      { new: true, runValidators: true }
    );

    if (!category) {
      return res.status(404).json({ error: "Category not found" });
    }

    res.json(category);
  } catch (err) {
    res.status(400).json({ error: "Failed to update category", details: err.message });
  }
};

/**
 * Reorder categories via drag-drop (admin)
 * Expects: { order: [{ id, displayOrder }, ...] }
 */
const reorderCategories = async (req, res) => {
  try {
    const { order } = req.body;

    if (!order || !Array.isArray(order)) {
      return res.status(400).json({ error: "Invalid order format" });
    }

    // Update displayOrder for each category
    for (const item of order) {
      await Category.findByIdAndUpdate(item.id, { displayOrder: item.displayOrder });
    }

    // Return updated categories - optimized with lean() and field selection
    const categories = await Category.find()
      .sort({ displayOrder: 1 })
      .lean() // Return plain objects for faster response
      .select('name slug displayOrder isActive icon _id');
    res.json(categories);
  } catch (err) {
    res.status(400).json({ error: "Failed to reorder categories", details: err.message });
  }
};

// ─────────────────────────────────────────────────────────────
// DELETE
// ─────────────────────────────────────────────────────────────

/**
 * Delete category (admin)
 * Should reassign products to parent category or unset categoryId
 */
const deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;

    // Find all products in this category
    const productsInCategory = await Cloth.find({ categoryId: id });

    // Option 1: Unset categoryId for all products
    // Option 2: Move to parent category if exists
    if (productsInCategory.length > 0) {
      const category = await Category.findById(id);
      const parentId = category.parentCategory || null;

      await Cloth.updateMany({ categoryId: id }, { categoryId: parentId });
    }

    // Delete the category
    const category = await Category.findByIdAndDelete(id);

    if (!category) {
      return res.status(404).json({ error: "Category not found" });
    }

    res.json({ message: "Category deleted successfully", category });
  } catch (err) {
    res.status(500).json({ error: "Failed to delete category", details: err.message });
  }
};

module.exports = {
  getAllCategories,
  getCategory: (req, res) => {
    // Not explicitly required, but useful for getting details
    const { id } = req.params;
    Category.findById(id)
      .populate("parentCategory", "name slug")
      .then((category) => {
        if (!category) {
          return res.status(404).json({ error: "Category not found" });
        }
        res.json(category);
      })
      .catch((err) => res.status(500).json({ error: err.message }));
  },
  createCategory,
  updateCategory,
  deleteCategory,
  reorderCategories,
  getCategoryWithProducts,
};
