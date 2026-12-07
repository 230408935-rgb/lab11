import mongoose from 'mongoose';
import { toJSONOptions } from './toJSON.js';

const bookSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Title is required'], trim: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'Author', required: true },
    genre: { type: String, required: [true, 'Genre is required'], trim: true },
    rating: { type: Number, min: 1, max: 5 },
    tags: { type: [String], default: [] },
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

bookSchema.index({ owner: 1, title: 1, author: 1 }, { unique: true });

bookSchema.set('toJSON', toJSONOptions);

export default mongoose.model('Book', bookSchema);
