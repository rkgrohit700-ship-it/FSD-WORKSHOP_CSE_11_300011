import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const JWT_SECRET = () => process.env.JWT_SECRET || 'dev_hrms_jwt_secret_key';

export function signToken(userId) {
  return jwt.sign({ id: userId }, JWT_SECRET(), {
    expiresIn: process.env.JWT_EXPIRE || '7d',
  });
}

export async function protect(req, res, next) {
  try {
    let token = null;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({ message: 'Authentication required. Please log in.' });
    }

    const decoded = jwt.verify(token, JWT_SECRET());
    const user = await User.findById(decoded.id).populate({
      path: 'employee',
      populate: { path: 'department', select: 'name code' },
    });

    if (!user) {
      return res.status(401).json({ message: 'User account no longer exists.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ message: 'Your account is inactive. Contact HR or Admin.' });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired authentication token.' });
  }
}

export function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: `Access denied. Required role: ${allowedRoles.join(' or ')}.`,
      });
    }
    next();
  };
}
