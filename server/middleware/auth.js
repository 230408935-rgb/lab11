import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import User from '../models/User.js';
export function validateId(req,res,next){
 if(!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({error:'Id must be a valid MongoDB ObjectId.'});
 next();
}
export async function requireAuth(req,res,next){
 try {
  const header=req.get('Authorization')||'';
  if(!header.startsWith('Bearer ')) return unauthorized(res);
  const token=header.slice(7).trim();
  if(!token) return unauthorized(res);
  let payload;
  try { payload=jwt.verify(token,process.env.JWT_SECRET,{algorithms:['HS256']}); }
  catch(err){ if(err.name==='JsonWebTokenError'||err.name==='TokenExpiredError'||err.name==='NotBeforeError') return unauthorized(res); throw err; }
  if(typeof payload.sub!=='string') return unauthorized(res);
  const user=await User.findById(payload.sub);
  if(!user) return unauthorized(res);
  req.user=user;
  next();
 } catch(err){ next(err); }
}
function unauthorized(res){res.set('WWW-Authenticate','Bearer').status(401).json({error:'Authentication required.'});}
export function requireRole(...roles){return (req,res,next)=>{if(!req.user||!roles.includes(req.user.role)) return res.status(403).json({error:'You do not have permission to perform this action.'}); next();};}
