const express = require('express');
const Setting = require('../models/Setting');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

// Any signed-in user can read the brand name; only admins can change it.
router.get('/brand', async (req, res) => {
  try {
    res.json({ brandName: await Setting.getBrandName() });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch brand name', error: err.message });
  }
});

router.put('/brand', authorize('admin'), async (req, res) => {
  try {
    const brandName = typeof req.body.brandName === 'string' ? req.body.brandName.trim() : '';
    if (!brandName) return res.status(400).json({ message: 'Company / brand name cannot be empty' });
    if (brandName.length > 80) return res.status(400).json({ message: 'Company / brand name must be 80 characters or fewer' });
    res.json({ brandName: await Setting.setBrandName(brandName) });
  } catch (err) {
    res.status(500).json({ message: 'Failed to update brand name', error: err.message });
  }
});

module.exports = router;
