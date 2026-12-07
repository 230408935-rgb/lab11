import { useEffect, useState } from 'react';
import { useAuth } from '../AuthContext.jsx';
import * as booksApi from '../api/books.js';
import * as authorsApi from '../api/authors.js';

export default function BooksPage() {
  const { user, logout } = useAuth();
  const isAdmin = user.role === 'admin';

  const [books, setBooks] = useState([]);
  const [authors, setAuthors] = useState([]);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ title: '', genre: '', author: '' });
  const [newAuthor, setNewAuthor] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([booksApi.listBooks(), authorsApi.listAuthors()])
      .then(([b, a]) => {
        if (!active) return;
        setBooks(b);
        setAuthors(a);
      })
      .catch((err) => active && setError(err.message));
    return () => {
      active = false;
    };
  }, []);

  const addBook = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const created = await booksApi.createBook(form);
      setBooks((prev) => [created, ...prev]);
      setForm({ title: '', genre: '', author: form.author });
    } catch (err) {
      setError(err.message);
    }
  };

  const removeBook = async (id) => {
    setError('');
    try {
      await booksApi.deleteBook(id);
      setBooks((prev) => prev.filter((b) => b.id !== id));
    } catch (err) {
      setError(err.message);
    }
  };

  const addAuthor = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const created = await authorsApi.createAuthor(newAuthor);
      setAuthors((prev) => [...prev, created]);
      setNewAuthor('');
    } catch (err) {
      setError(err.message);
    }
  };

  const renameAuthor = async (author) => {
    const name = window.prompt('New name', author.name);
    if (!name || name === author.name) return;
    setError('');
    try {
      const updated = await authorsApi.updateAuthor(author.id, name);
      setAuthors((prev) => prev.map((a) => (a.id === updated.id ? updated : a)));
      setBooks((prev) => prev.map((b) => (b.author?.id === updated.id ? { ...b, author: updated } : b)));
    } catch (err) {
      setError(err.message);
    }
  };

  const removeAuthor = async (id) => {
    setError('');
    try {
      await authorsApi.deleteAuthor(id);
      setAuthors((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <main>
      <header>
        <p>
          Signed in as {user.email} ({user.role}){' '}
          <button type="button" onClick={logout}>Log out</button>
        </p>
        <h1>My books</h1>
      </header>

      {error && <p role="alert">{error}</p>}

      <form onSubmit={addBook}>
        <input placeholder="Title" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
        <input placeholder="Genre" value={form.genre} onChange={(e) => setForm({ ...form, genre: e.target.value })} required />
        <select value={form.author} onChange={(e) => setForm({ ...form, author: e.target.value })} required>
          <option value="">Author...</option>
          {authors.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </select>
        <button type="submit">Add book</button>
      </form>

      <ul>
        {books.map((b) => (
          <li key={b.id}>
            {b.title} by {b.author?.name} ({b.genre}){b.rating ? `, rated ${b.rating}` : ''}{' '}
            <button type="button" onClick={() => removeBook(b.id)}>Delete</button>
          </li>
        ))}
      </ul>

      <h2>Authors</h2>
      <form onSubmit={addAuthor}>
        <input placeholder="New author" value={newAuthor} onChange={(e) => setNewAuthor(e.target.value)} required />
        <button type="submit">Add author</button>
      </form>
      <ul>
        {authors.map((a) => (
          <li key={a.id}>
            {a.name}
            {isAdmin && (
              <>
                {' '}
                <button type="button" onClick={() => renameAuthor(a)}>Edit</button>
                <button type="button" onClick={() => removeAuthor(a.id)}>Delete</button>
              </>
            )}
          </li>
        ))}
      </ul>
    </main>
  );
}