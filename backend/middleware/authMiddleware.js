const jwt = require('jsonwebtoken');
const Admin = require('../models/Admin');
const Instructor = require('../models/Instructor');
const Student = require('../models/Student');

// Map each role to its MongoDB collection model
const roleModels = {
  admin: Admin,
  instructor: Instructor,
  student: Student,
};

// Verify JWT token and load the user (blocks deactivated accounts)
const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Not authorized. Token missing.' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const Model = roleModels[decoded.role];
    if (!Model) {
      return res.status(401).json({ message: 'Invalid user role in token.' });
    }

    const user = await Model.findById(decoded.id).select('-password');
    if (!user) {
      return res.status(401).json({ message: 'User not found.' });
    }

    if (user.status === 'inactive') {
      return res.status(403).json({
        message: 'Your account has been deactivated by admin.',
      });
    }

    req.user = user;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Not authorized. Invalid token.' });
  }
};

// Require account status to be "active" (blocks pending/rejected instructors from protected actions)
const requireActive = (req, res, next) => {
  if (!req.user || req.user.status !== 'active') {
    return res.status(403).json({
      message: 'Your account must be approved by an admin before accessing this.',
    });
  }
  next();
};

// Restrict route access to specific roles (e.g. authorize('admin'))
const authorize = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res
        .status(403)
        .json({ message: 'You do not have permission to access this resource.' });
    }
    next();
  };
};

module.exports = { protect, requireActive, authorize, roleModels };
