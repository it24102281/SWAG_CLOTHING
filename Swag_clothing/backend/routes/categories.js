// routes/categories.js (NEW MVC Route)
// MVC Layer: Route – Maps HTTP verbs + paths to Category Controller methods

const express = require("express");
const router = express.Router();
const {
  getAllCategories,
  getCategory,
  createCategory,
  updateCategory,
  deleteCategory,
  reorderCategories,
  getCategoryWithProducts,
} = require("../controllers/categoryController");
const { protect, isAdmin } = require("../middleware/authMiddleware");

// GET /api/categories – All categories (public for customers)
router.get("/", getAllCategories);

// GET /api/categories/:slug – Get category by slug with products (public)
router.get("/:slug", getCategoryWithProducts);

// POST /api/categories – Create new category (admin)
router.post("/", protect, isAdmin, createCategory);

// PUT /api/categories/:id – Update category (admin)
router.put("/:id", protect, isAdmin, updateCategory);

// PUT /api/categories/reorder – Drag-drop reordering (admin)
router.put("/reorder/all", protect, isAdmin, reorderCategories);

// DELETE /api/categories/:id – Delete category (admin)
router.delete("/:id", protect, isAdmin, deleteCategory);

module.exports = router;
