const Order = require('../models/Order');
const { FinanceEntry } = require('../models/FinanceEntry');

// Get orders per month statistics
const getOrdersPerMonth = async (req, res) => {
  try {
    const orders = await Order.aggregate([
      {
        $group: {
          _id: { $substr: ["$createdAt", 0, 7] }, // '2025-07'
          totalOrders: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);
    res.json(orders);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to get orders stats" });
  }
};

// Get finance per month statistics (income / expenses)
const getFinancePerMonth = async (req, res) => {
  try {
    const finance = await FinanceEntry.aggregate([
      {
        $group: {
          _id: { $substr: ["$createdAt", 0, 7] },
          income: { $sum: "$income" },
          outcome: { $sum: "$outcome" }
        }
      },
      { $sort: { _id: 1 } }
    ]);
    res.json(finance);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to get finance stats" });
  }
};

module.exports = {
  getOrdersPerMonth,
  getFinancePerMonth
};
