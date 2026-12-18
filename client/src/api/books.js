import {request} from './request.js';
export async function getBooks(params={}){const q=new URLSearchParams(Object.entries(params).filter(([,v])=>v!==''&&v!==undefined));const r=await request(`/books?${q}`);return {books:r.data,total:Number(r.headers.get('X-Total-Count')||0)};}
export async function createBook(book){return (await request('/books',{method:'POST',body:JSON.stringify(book)})).data;}
export async function updateBook(id,book){return (await request(`/books/${id}`,{method:'PATCH',body:JSON.stringify(book)})).data;}
export async function deleteBook(id){return request(`/books/${id}`,{method:'DELETE'});}
export async function getStats(){return (await request('/stats')).data;}
