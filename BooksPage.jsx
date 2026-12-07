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

  