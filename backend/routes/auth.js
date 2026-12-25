const express = require('express');
const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const { protect } = require('../middleware/auth');
const { sendError } = require('../utils/sendError');
const router = express.Router();
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return res.status(400).json({
        message: 'Email and password are required',
      });
    }
    const user = await User.findOne({
      email: email.trim().toLowerCase(),
    }).select('+password');
    if (!user) {
      return res.status(401).json({
        message: 'Invalid email or password',
      });
    }
    if (!user.isActive) {
      return res.status(403).json({
        message: 'This account has been deactivated. Contact your admin.',
      });
    }
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        message: 'Invalid email or password',
      });
    }
    const token = generateToken(user);
    res.json({
      token,
      user: user.toSafeObject(),
    });
  } catch (err) {
    sendError(res, err, 'Server error during login');
  }
});
router.get('/me', protect, async (req, res) => {
  res.json({
    user: req.user.toSafeObject(),
  });
});
// Self-service: update the logged-in user's own display name.
// Email can only be changed by admins.
router.put('/profile', protect, async (req, res) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    if (!name) {
      return res.status(400).json({ message: 'Name is required' });
    }
    if (name.length > 80) {
      return res.status(400).json({ message: 'Name must be 80 characters or fewer' });
    }
    if (typeof req.body.email === 'string') {
      const email = req.body.email.trim().toLowerCase();
      if (email !== req.user.email) {
        if (req.user.role !== 'admin') {
          return res.status(403).json({ message: 'Only admins can change their email' });
        }
        if (!/^\S+@\S+\.\S+$/.test(email)) {
          return res.status(400).json({ message: 'Please provide a valid email' });
        }
        const taken = await User.findOne({ email, _id: { $ne: req.user._id } });
        if (taken) {
          return res.status(400).json({ message: 'A user with this email already exists' });
        }
        req.user.email = email;
      }
    }
    req.user.name = name;
    await req.user.save();
    res.json({ user: req.user.toSafeObject() });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(400).json({ message: 'A user with this email already exists' });
    }
    sendError(res, err, 'Failed to update profile');
  }
});

// Self-service: change the logged-in user's own password (requires the current one).
router.put('/password', protect, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string' || !currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current and new password are required' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters' });
    }
    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ message: 'Current password is incorrect' });
    }
    if (await user.comparePassword(newPassword)) {
      return res.status(400).json({ message: 'New password must be different from the current one' });
    }
    user.password = newPassword;
    await user.save();
    res.json({ message: 'Password updated successfully' });
  } catch (err) {
    sendError(res, err, 'Failed to update password');
  }
});

module.exports = router;
