import {request} from './request.js';
export async function login(email,password){return (await request('/auth/login',{method:'POST',body:JSON.stringify({email,password})})).data;}
export async function register(email,password){return (await request('/auth/register',{method:'POST',body:JSON.stringify({email,password})})).data;}
export async function me(){return (await request('/me')).data;}
