// routes/finance.js (expanded MVC Routes)
// MVC Layer: Route – Maps HTTP verbs + paths to Finance Controller methods

const express = require("express");
const router = express.Router();
const {
  getAllFinanceEntries,
  createFinanceEntry,
  updateFinanceEntry,
  deleteFinanceEntry,
  getRevenueReport,
  getBudgetStatus,
  updateBudget,
  deleteBudget,
  getFinanceReport,
  getOrderIncome,
  getComprehensiveFinanceReport,
  getAllFinanceData,
} = require("../controllers/financeController");

// GET /api/finance – Get all finance entries
router.get("/", getAllFinanceEntries);

// GET /api/finance/report – Finance summary report
router.get("/report", getFinanceReport);

// GET /api/finance/orders – Get income from orders
router.get("/orders", getOrderIncome);

// GET /api/finance/comprehensive?month=2024-03 – Combined report (orders + expenses)
router.get("/comprehensive", getComprehensiveFinanceReport);

// GET /api/finance/all-data – All transactions combined (for dashboard)
router.get("/all-data", getAllFinanceData);

// GET /api/finance/monthly – Monthly revenue report for line chart
router.get("/monthly", getRevenueReport);

// GET /api/finance/budget?month=2024-03 – Budget status with alerts
router.get("/budget", getBudgetStatus);

// POST /api/finance – Record new payment or expense
router.post("/", createFinanceEntry);

// PUT /api/finance/budget – Set/update monthly budget target
router.put("/budget", updateBudget);

// DELETE /api/finance/budget?month=2024-03 – Remove monthly budget target
router.delete("/budget", deleteBudget);

// PUT /api/finance/:id – Edit a finance entry
router.put("/:id", updateFinanceEntry);

// DELETE /api/finance/:id – Delete incorrect entry
router.delete("/:id", deleteFinanceEntry);

module.exports = router;
