import {request} from './request.js';
export async function getAuthors(){return (await request('/authors')).data;}
export async function createAuthor(author){return (await request('/authors',{method:'POST',body:JSON.stringify(author)})).data;}
export async function updateAuthor(id,author){return (await request(`/authors/${id}`,{method:'PATCH',body:JSON.stringify(author)})).data;}
export async function deleteAuthor(id){return request(`/authors/${id}`,{method:'DELETE'});}
