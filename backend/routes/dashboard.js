const express = require('express');
const Lead = require('../models/Lead');
const Invoice = require('../models/Invoice');
const Expense = require('../models/Expense');
const Client = require('../models/Client');
const { protect, authorize } = require('../middleware/auth');
const { currentMonthKey, monthKeyOf, monthRange } = require('../utils/dates');
const { sendError } = require('../utils/sendError');
const router = express.Router();

router.use(protect);
router.use(authorize('admin', 'manager'));

// Lightweight cross-module snapshot for the Overview dashboard.
router.get('/business-snapshot', async (req, res) => {
  try {
    const month = currentMonthKey();
    const { start: monthStart, end: monthEnd } = monthRange(month);

    const [openLeadsCount, activeClientsCount, invoices, expenseAgg] = await Promise.all([
      Lead.countDocuments({ status: { $nin: ['won', 'lost'] } }),
      Client.countDocuments({ status: 'active' }),
      req.user.role === 'admin' ? Invoice.find() : Promise.resolve([]),
      req.user.role === 'admin'
        ? Expense.aggregate([
            { $match: { date: { $gte: monthStart, $lt: monthEnd } } },
            { $group: { _id: null, total: { $sum: '$amount' } } },
          ])
        : Promise.resolve([]),
    ]);

    let outstandingInvoices = 0;
    let revenueThisMonth = 0;
    invoices.forEach((inv) => {
      if (Invoice.OUTSTANDING_STATUSES.includes(inv.status)) outstandingInvoices += inv.total;
      if (inv.status === 'paid' && inv.paidDate && monthKeyOf(inv.paidDate) === month) {
        revenueThisMonth += inv.total;
      }
    });

    res.json({
      openLeadsCount,
      activeClientsCount,
      outstandingInvoices,
      revenueThisMonth,
      expensesThisMonth: expenseAgg[0]?.total || 0,
      financeVisible: req.user.role === 'admin',
    });
  } catch (err) {
    sendError(res, err, 'Failed to fetch business snapshot');
  }
});

module.exports = router;
