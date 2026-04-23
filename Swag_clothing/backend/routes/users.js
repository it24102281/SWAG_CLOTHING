const express = require("express");
const router = express.Router();
const {
  getCurrentUser,
  getAllUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
} = require("../controllers/userController");
const { protect } = require("../middleware/authMiddleware");
const {
  validateMongoIdParam,
  validateUserCreate,
  validateUserUpdate,
} = require('../middleware/requestValidation');

// GET /api/users/me - Get current logged-in user (protected)
router.get("/me", protect, getCurrentUser);

// GET /api/users - Fetch all users
router.get("/", getAllUsers);

// GET /api/users/:id - Fetch single user
router.get("/:id", validateMongoIdParam, getUserById);

// POST /api/users - Create user
router.post("/", validateUserCreate, createUser);

// PUT /api/users/:id - Update user
router.put("/:id", validateMongoIdParam, validateUserUpdate, updateUser);

// DELETE /api/users/:id - Delete user
router.delete("/:id", validateMongoIdParam, deleteUser);

module.exports = router;
