import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;

function unauthorized(res) {
  res.set('WWW-Authenticate', 'Bearer');
  return res.status(401).json({ error: 'Authentication required' });
  }

export async function requireAuth(req, res, next) {
  try {
    const parts = (req.get('Authorization') || '').split(' ');
    if (parts.length !== 2 || parts[0] !== 'Bearer' || !parts[1]) return unauthorized(res);

    let payload;
    try {
        payload = jwt.verify(parts[1], process.env.JWT_SECRET, { algorithms: ['HS256'] });
    } catch (err) {
        if (err instanceof jwt.JsonWebTokenError) return unauthorized(res);
      throw err;
    }

    if (typeof payload.sub !== 'string' || !OBJECT_ID.test(payload.sub)) return unauthorized(res);

    const user = await User.findById(payload.sub);

    if (!user) return unauthorized(res);

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to do this' });
    }
    next();
  };
}