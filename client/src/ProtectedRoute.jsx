import React from 'react';import {Navigate,useLocation} from 'react-router-dom';import {useAuth} from './AuthContext.jsx';
export default function ProtectedRoute({children}){const {user,token}=useAuth();const location=useLocation();if(!token)return <Navigate to="/login" replace state={{from:location}}/>;if(!user)return <p>Loading session...</p>;return children;}
