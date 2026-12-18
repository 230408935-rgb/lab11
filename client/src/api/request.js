const API_URL=import.meta.env.VITE_API_URL||'http://localhost:3000/api';
let token=localStorage.getItem('reading-list-token');let unauthorizedHandler=()=>{};
export function setToken(value){token=value;}
export function setUnauthorizedHandler(fn){unauthorizedHandler=fn;}
export async function request(path,options={}){const headers={...(options.body?{'Content-Type':'application/json'}:{}),...(options.headers||{}),...(token?{Authorization:`Bearer ${token}`}:{})};const sentToken=Boolean(token);const response=await fetch(`${API_URL}${path}`,{...options,headers});const text=await response.text();let data=null;try{data=text?JSON.parse(text):null;}catch{data={error:text||'Unexpected server response.'};}if(response.status===401&&sentToken)unauthorizedHandler();if(!response.ok){const error=new Error(data?.error||`Request failed (${response.status}).`);error.status=response.status;error.details=data?.details;throw error;}return {data,headers:response.headers,status:response.status};}
