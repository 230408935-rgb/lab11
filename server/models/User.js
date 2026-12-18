import mongoose from 'mongoose';
import { publicDocumentTransform } from './transform.js';
const userSchema = new mongoose.Schema({
  email: { type: String, required: true, trim: true, lowercase: true, match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address.'] },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['user','admin'], default: 'user', required: true }
}, { timestamps: true, strict: true, toJSON: { transform: publicDocumentTransform } });
userSchema.index({ email: 1 }, { unique: true });
export default mongoose.model('User', userSchema);
