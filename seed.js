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

  await Book.create([
    { title: '1984', author: orwell._id, genre: 'Dystopia', rating: 5, tags: ['classic', 'politics'], owner: alice._id },
    { title: 'Animal Farm', author: orwell._id, genre: 'Satire', rating: 4, tags: ['classic'], owner: alice._id },
    { title: 'The Dispossessed', author: le_guin._id, genre: 'Science Fiction', tags: ['anarchism'], owner: alice._id },
    { title: 'Pride and Prejudice', author: austen._id, genre: 'Romance', rating: 4, owner: alice._id },
    { title: '1984', author: orwell._id, genre: 'Dystopia', rating: 4, tags: ['reread'], owner: bob._id }, 
    { title: 'Dune', author: herbert._id, genre: 'Science Fiction', rating: 5, tags: ['epic', 'desert'], owner: bob._id },
    { title: 'A Wizard of Earthsea', author: le_guin._id, genre: 'Fantasy', owner: bob._id },
    { title: 'Emma', author: austen._id, genre: 'Romance', tags: ['classic'], owner: bob._id },
  ]);

  console.log('Seeded: 3 users (2 users + 1 admin), 4 authors, 8 books');
} finally {
  await mongoose.disconnect();
}