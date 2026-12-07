import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

import User from './models/User.js';
import Book from './models/Book.js';
import Author from './models/Author.js';
import { requestLogger } from './middleware/logger.js';
import { validateId } from './middleware/validateId.js';
import { requireAuth, requireRole } from './middleware/auth.js';


const { PORT = 3000, CLIENT_ORIGIN, MONGODB_URI, JWT_SECRET, JWT_EXPIRES_IN = '1h' } = process.env;

if (!JWT_SECRET || JWT_SECRET.length < 32) {
  console.error('JWT_SECRET is missing or shorter than 32 characters. Set it in server/.env');
  process.exit(1);
}
if (!MONGODB_URI || !CLIENT_ORIGIN) {
  console.error('MONGODB_URI and CLIENT_ORIGIN must be set in server/.env');
  process.exit(1);
}

const DUMMY_HASH = await bcrypt.hash('dummy-password-for-timing', 12);

const app = express();

app.use(requestLogger); 

app.use(cors({ origin: CLIENT_ORIGIN }));

app.use(express.json()); 


const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

app.post('/api/auth/register', async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Email and password must be strings' });
  }
  if (!EMAIL_RE.test(email.trim())) {
    return res.status(400).json({ error: 'Email format is not valid' });
  }
  if (password.length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters' });
  }
  if (Buffer.byteLength(password, 'utf8') > 72) {
    return res.status(400).json({ error: 'Password must be at most 72 bytes' });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  try {
     const user = await User.create({ email, passwordHash });
    res.status(201).json(user);
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'Email is already registered' });
    throw err;
  }
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Email and password must be strings' });
  }

  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);

  if (!user || !ok) {
    res.set('WWW-Authenticate', 'Bearer');
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  const token = jwt.sign({ role: user.role }, JWT_SECRET, {
    algorithm: 'HS256',
    subject: String(user._id),
    expiresIn: JWT_EXPIRES_IN,
  });
  res.json({ token, user });
});

app.use('/api/me', requireAuth);
app.use('/api/books', requireAuth);
app.use('/api/stats', requireAuth);
app.use('/api/authors', requireAuth);

app.get('/api/me', (req, res) => res.json(req.user));

const BOOK_FIELDS = ['title', 'author', 'genre', 'rating', 'tags'];

function pickBookFields(body) {
  const out = {};
  for (const key of BOOK_FIELDS) if (body && body[key] !== undefined) out[key] = body[key];
  return out;
  }

async function authorExists(id) {
  return mongoose.isValidObjectId(id) && (await Author.exists({ _id: id }));
}

app.get('/api/books', async (req, res) => {
  const books = await Book.find({ owner: req.user._id }).populate('author').sort({ createdAt: -1 });
  res.json(books);
});

app.get('/api/books/:id', validateId, async (req, res) => {
  const book = await Book.findOne({ _id: req.params.id, owner: req.user._id }).populate('author');
  if (!book) return res.status(404).json({ error: 'Book not found' });
  res.json(book);
});

app.post('/api/books', async (req, res) => {
  const data = pickBookFields(req.body);
  if (!(await authorExists(data.author))) return res.status(400).json({ error: 'Author does not exist' });
  try {
    const book = await Book.create({ ...data, owner: req.user._id });
    await book.populate('author');
    res.status(201).json(book);
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'You already have this book' });
    throw err;
  }
});

async function updateBook(req, res, replace) {
  const data = pickBookFields(req.body);
  if (data.author !== undefined && !(await authorExists(data.author))) {
    return res.status(400).json({ error: 'Author does not exist' });
  }
  const update = replace
    ? { ...data, rating: data.rating ?? null, tags: data.tags ?? [] 
        
        : data;
  try {
    const book = await Book.findOneAndUpdate(
      { _id: req.params.id, owner: req.user._id },
      update,
      { new: true, runValidators: true }
    ).populate('author');
    if (!book) return res.status(404).json({ error: 'Book not found' });
    res.json(book);
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'You already have this book' });
    throw err;
  }
}

app.put('/api/books/:id', validateId, (req, res) => updateBook(req, res, true));
app.patch('/api/books/:id', validateId, (req, res) => updateBook(req, res, false));

app.delete('/api/books/:id', validateId, async (req, res) => {
  const book = await Book.findOneAndDelete({ _id: req.params.id, owner: req.user._id });
  if (!book) return res.status(404).json({ error: 'Book not found' });
  res.status(204).end();
});


app.get('/api/stats', async (req, res) => {
  const owner = req.user._id;

  const [total, byGenre, rated] = await Promise.all([
    Book.countDocuments({ owner }),
    Book.aggregate([{ $match: { owner } }, { $group: { _id: '$genre', count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    Book.aggregate([{ $match: { owner, rating: { $ne: null } } }, { $group: { _id: null, avg: { $avg: '$rating' }, n: { $sum: 1 } } }]),
  ]);
  res.json({
    totalBooks: total,
    byGenre: byGenre.map((g) => ({ genre: g._id, count: g.count })),
    ratedBooks: rated[0]?.n ?? 0,
    averageRating: rated[0] ? Number(rated[0].avg.toFixed(2)) : null,
  });
});

app.get('/api/authors', async (req, res) => {
  res.json(await Author.find().sort({ name: 1 }));
});

app.get('/api/authors/:id', validateId, async (req, res) => {
  const author = await Author.findById(req.params.id);
  if (!author) return res.status(404).json({ error: 'Author not found' });
  res.json(author);
});

app.post('/api/authors', async (req, res) => {
  try {
    const author = await Author.create({ name: req.body?.name });
    res.status(201).json(author);
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'Author already exists' });
    throw err;
  }
});

app.patch('/api/authors/:id', requireRole('admin'), validateId, async (req, res) => {
  try {
    const author = await Author.findByIdAndUpdate(
      req.params.id,
      { name: req.body?.name },
      { new: true, runValidators: true }
    );
    if (!author) return res.status(404).json({ error: 'Author not found' });
    res.json(author);
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ error: 'Author already exists' });
    throw err;
  }
});

app.delete('/api/authors/:id', requireRole('admin'), validateId, async (req, res) => {

    if (await Book.exists({ author: req.params.id })) {
    return res.status(409).json({ error: 'Author still has books' });
  }
  const author = await Author.findByIdAndDelete(req.params.id);
  if (!author) return res.status(404).json({ error: 'Author not found' });
  res.status(204).end();
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Route not found' }));

app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Malformed JSON body' });
  if (err.name === 'ValidationError') {
    return res.status(400).json({ error: Object.values(err.errors).map((e) => e.message).join(', ') });
  }
  if (err.name === 'CastError') return res.status(400).json({ error: 'Invalid value' });
  console.error(err);
  res.status(500).json({ error: 'Internal server error' });
});

await mongoose.connect(MONGODB_URI);
app.listen(PORT, () => console.log(`Server listening on port ${PORT}`));