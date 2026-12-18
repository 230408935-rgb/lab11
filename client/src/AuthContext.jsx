import React,{createContext,useContext,useEffect,useMemo,useState} from 'react';
import {login as apiLogin,register as apiRegister,me as apiMe} from './api/auth.js';
import {setToken,setUnauthorizedHandler} from './api/request.js';
const AuthContext=createContext(null);
const stored=()=>{try{return JSON.parse(localStorage.getItem('reading-list-session')||'null');}catch{return null;}};
export function AuthProvider({children}){const initial=stored();const [token,setTokenState]=useState(initial?.token||'');const [user,setUser]=useState(initial?.user||null);const [message,setMessage]=useState('');
 setToken(token);
 const logout=(notice='')=>{localStorage.removeItem('reading-list-session');setTokenState('');setUser(null);setToken('');setMessage(notice);};
 setUnauthorizedHandler(()=>logout('Your session has expired.'));
 useEffect(()=>{if(token){localStorage.setItem('reading-list-session',JSON.stringify({token,user}));}else localStorage.removeItem('reading-list-session');},[token,user]);
 useEffect(()=>{let active=true;if(token&&!user){apiMe().then(u=>{if(active)setUser(u);}).catch(()=>{});}return()=>{active=false;};},[]);
 const signIn=async(email,password)=>{const result=await apiLogin(email,password);setTokenState(result.token);setToken(result.token);setUser(result.user);setMessage('');return result.user;};
 const signUp=async(email,password)=>{await apiRegister(email,password);return signIn(email,password);};
 const value=useMemo(()=>({user,token,login:signIn,register:signUp,logout,message,setMessage}),[user,token,message]);
 return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;}
export function useAuth(){return useContext(AuthContext);}
