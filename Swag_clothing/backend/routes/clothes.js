// routes/clothes.js (expanded MVC Routes)
// MVC Layer: Route – Maps HTTP verbs + paths to Inventory Controller methods

const express = require("express");
const router = express.Router();
const {
  getAllClothes,
  getClothById,
  createCloth,
  updateCloth,
  updateStock,
  deleteCloth,
  getOutOfStockProducts,
  getLowStockAlerts,
  getTopSellers,
  getInventoryReport,
  getLatestProducts,
  uploadProductImage,
} = require("../controllers/clothController");
const uploadProductImageMiddleware = require("../middleware/uploadProductImage");

// GET /api/clothes – Get all products
router.get("/", getAllClothes);

// GET /api/clothes/latest – Get latest 4 products (for home page)
router.get("/latest", getLatestProducts);

// GET /api/clothes/out-of-stock – Products with zero stock (shown to customers)
router.get("/out-of-stock", getOutOfStockProducts);

// GET /api/clothes/low-stock – Products with stock < 5 (admin alert)
router.get("/low-stock", getLowStockAlerts);

// GET /api/clothes/top-sellers – Best selling products (admin special view)
router.get("/top-sellers", getTopSellers);

// GET /api/clothes/report – Inventory summary report
router.get("/report", getInventoryReport);

// POST /api/clothes/upload-image – Upload cropped product image
router.post(
  "/upload-image",
  uploadProductImageMiddleware.single("image"),
  uploadProductImage
);

// GET /api/clothes/:id – Get single product
router.get("/:id", getClothById);

// POST /api/clothes – Add new product
router.post("/", createCloth);

// PUT /api/clothes/:id – Update product
router.put(
  "/:id",
  uploadProductImageMiddleware.single("image"),
  updateCloth
);

// PATCH /api/clothes/:id/stock – Update stock only
router.patch("/:id/stock", updateStock);

// DELETE /api/clothes/:id – Delete product
router.delete("/:id", deleteCloth);

module.exports = router;
