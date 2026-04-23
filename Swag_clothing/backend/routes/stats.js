const express = require("express");
const router = express.Router();
const {
  getOrdersPerMonth,
  getFinancePerMonth
} = require("../controllers/statsController");

// Orders per month
router.get("/orders-per-month", getOrdersPerMonth);

// Finance per month (income / expenses)
router.get("/finance-per-month", getFinancePerMonth);

module.exports = router;
