import jwt from 'jsonwebtoken';
import User from '../models/User.js';

/**
 * Verify JWT Bearer token and attach authenticated user to req.user.
 */
export const protect = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ message: 'Not authorized, no token provided' });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({ message: 'Not authorized, no token provided' });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return next(new Error('JWT_SECRET is not defined in environment variables'));
  }

  try {
    const decoded = jwt.verify(token, secret);
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({ message: 'Not authorized, user not found' });
    }

    if (user.isVerified === false) {
      return res.status(403).json({ message: 'Please verify your email before continuing' });
    }

    req.user = user;
    return next();
  } catch (error) {
    const message =
      error.name === 'TokenExpiredError'
        ? 'Not authorized, token expired'
        : 'Not authorized, invalid token';
    return res.status(401).json({ message });
  }
};

/**
 * Optionally attach req.user when a valid Bearer token is present; never rejects public requests.
 */
export const optionalProtect = async (req, _res, next) => {
  req.user = null;
  const authHeader = req.headers.authorization;
  const secret = process.env.JWT_SECRET;
  if (!authHeader?.startsWith('Bearer ') || !secret) {
    return next();
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return next();
  }

  try {
    const decoded = jwt.verify(token, secret);
    const user = await User.findById(decoded.id).select('_id isVerified').lean();
    if (user && user.isVerified !== false) {
      req.user = user;
    }
  } catch {
    // Public endpoints stay accessible even if a stale/invalid token is sent.
  }
  return next();
};
