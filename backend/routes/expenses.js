const express = require('express');
const Expense = require('../models/Expense');
const { protect, authorize } = require('../middleware/auth');
const { currentMonthKey, monthRange } = require('../utils/dates');
const { sendError } = require('../utils/sendError');
const router = express.Router();

router.use(protect);
router.use(authorize('admin'));

router.get('/', async (req, res) => {
  try {
    const filter = {};
    if (req.query.category) filter.category = req.query.category;
    if (req.query.from || req.query.to) {
      filter.date = {};
      if (req.query.from) filter.date.$gte = new Date(req.query.from);
      if (req.query.to) filter.date.$lte = new Date(req.query.to);
    }
    const expenses = await Expense.find(filter).populate('addedBy', 'name').sort({ date: -1 });
    res.json(expenses);
  } catch (err) {
    sendError(res, err, 'Failed to fetch expenses');
  }
});

router.get('/stats', async (req, res) => {
  try {
    const { start: monthStart, end: monthEnd } = monthRange(currentMonthKey());
    const [thisMonth, byCategory] = await Promise.all([
      Expense.aggregate([
        { $match: { date: { $gte: monthStart, $lt: monthEnd } } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      Expense.aggregate([{ $group: { _id: '$category', total: { $sum: '$amount' } } }]),
    ]);
    res.json({
      thisMonthTotal: thisMonth[0]?.total || 0,
      byCategory,
    });
  } catch (err) {
    sendError(res, err, 'Failed to fetch expense stats');
  }
});

router.post('/', async (req, res) => {
  try {
    const { title, category, amount, date, vendor, paymentMethod, notes } = req.body;
    if (!title || amount === undefined) {
      return res.status(400).json({ message: 'Title and amount are required' });
    }
    const expense = await Expense.create({
      title,
      category: Expense.CATEGORY_VALUES.includes(category) ? category : 'other',
      amount,
      date: date || Date.now(),
      vendor: vendor || '',
      paymentMethod: Expense.PAYMENT_METHOD_VALUES.includes(paymentMethod) ? paymentMethod : 'bank-transfer',
      notes: notes || '',
      addedBy: req.user._id,
    });
    res.status(201).json(await expense.populate('addedBy', 'name'));
  } catch (err) {
    sendError(res, err, 'Failed to create expense');
  }
});

router.put('/:id', async (req, res) => {
  try {
    const { title, category, amount, date, vendor, paymentMethod, notes } = req.body;
    const expense = await Expense.findById(req.params.id);
    if (!expense) return res.status(404).json({ message: 'Expense not found' });
    if (title !== undefined) expense.title = title;
    if (category !== undefined && Expense.CATEGORY_VALUES.includes(category)) expense.category = category;
    if (amount !== undefined) expense.amount = amount;
    if (date !== undefined) expense.date = date;
    if (vendor !== undefined) expense.vendor = vendor;
    if (paymentMethod !== undefined && Expense.PAYMENT_METHOD_VALUES.includes(paymentMethod))
      expense.paymentMethod = paymentMethod;
    if (notes !== undefined) expense.notes = notes;
    await expense.save();
    res.json(await expense.populate('addedBy', 'name'));
  } catch (err) {
    sendError(res, err, 'Failed to update expense');
  }
});

router.delete('/:id', async (req, res) => {
  try {
    const expense = await Expense.findByIdAndDelete(req.params.id);
    if (!expense) return res.status(404).json({ message: 'Expense not found' });
    res.json({ message: 'Expense deleted successfully' });
  } catch (err) {
    sendError(res, err, 'Failed to delete expense');
  }
});

module.exports = router;
