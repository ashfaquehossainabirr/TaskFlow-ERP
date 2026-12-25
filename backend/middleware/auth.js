const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { sendError } = require('../utils/sendError');
const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        message: 'Not authorized, no token provided',
      });
    }
    const token = authHeader.split(' ')[1];
    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      return res.status(401).json({
        message: 'Not authorized, invalid or expired token',
      });
    }
    const user = await User.findById(decoded.id);
    if (!user) {
      return res.status(401).json({
        message: 'Not authorized, user no longer exists',
      });
    }
    if (!user.isActive) {
      return res.status(403).json({
        message: 'This account has been deactivated',
      });
    }
    req.user = user;
    next();
  } catch (err) {
    // A database problem is not a login problem: a 401 here would sign the user out.
    return sendError(res, err, 'Could not verify your session. Please try again.');
  }
};
const authorize =
  (...roles) =>
  (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'You do not have permission to perform this action',
      });
    }
    next();
  };
module.exports = {
  protect,
  authorize,
};
