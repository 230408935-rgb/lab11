import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import User from './models/User.js';
import Author from './models/Author.js';
import Book from './models/Book.js';

const { MONGODB_URI, SEED_PASSWORD } = process.env;
if (!MONGODB_URI || !SEED_PASSWORD) {
  console.error('MONGODB_URI and SEED_PASSWORD must be set in server/.env');
  process.exit(1);
}

try {
  await mongoose.connect(MONGODB_URI);
  await Promise.all([Book.deleteMany({}), Author.deleteMany({}), User.deleteMany({})]);

  const passwordHash = await bcrypt.hash(SEED_PASSWORD, 12);
  const [alice, bob] = await User.create([
    { email: 'alice@example.com', passwordHash },
    { email: 'bob@example.com', passwordHash },
  ]);
  await User.create({ email: 'admin@example.com', passwordHash, role: 'admin' });

  const [orwell, le_guin, herbert, austen] = await Author.create([
    { name: 'George Orwell' },
    { name: 'Ursula K. Le Guin' },
    { name: 'Frank Herbert' },
    { name: 'Jane Austen' },
  ]);