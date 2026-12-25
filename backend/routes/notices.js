const express = require('express');
const Notice = require('../models/Notice');
const { protect, authorize } = require('../middleware/auth');
const { sendError } = require('../utils/sendError');
const router = express.Router();
router.use(protect);
router.get('/', async (req, res) => {
  try {
    const notices = await Notice.find().populate('createdBy', 'name role').sort({
      pinned: -1,
      createdAt: -1,
    });
    res.json(notices);
  } catch (err) {
    sendError(res, err, 'Failed to fetch notices');
  }
});
router.post('/', authorize('admin', 'manager'), async (req, res) => {
  try {
    const { title, message, priority, pinned } = req.body;
    if (!title || !message) {
      return res.status(400).json({
        message: 'Title and message are required',
      });
    }
    const notice = await Notice.create({
      title,
      message,
      priority: Notice.PRIORITY_VALUES.includes(priority) ? priority : 'normal',
      pinned: Boolean(pinned),
      createdBy: req.user._id,
    });
    const populated = await notice.populate('createdBy', 'name role');
    res.status(201).json(populated);
  } catch (err) {
    sendError(res, err, 'Failed to post notice');
  }
});
router.delete('/:id', authorize('admin', 'manager'), async (req, res) => {
  try {
    const notice = await Notice.findById(req.params.id);
    if (!notice)
      return res.status(404).json({
        message: 'Notice not found',
      });
    if (req.user.role !== 'admin' && String(notice.createdBy) !== String(req.user._id)) {
      return res.status(403).json({
        message: 'You can only delete notices you posted',
      });
    }
    await notice.deleteOne();
    res.json({
      message: 'Notice deleted successfully',
    });
  } catch (err) {
    sendError(res, err, 'Failed to delete notice');
  }
});
module.exports = router;
