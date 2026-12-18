import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import User from './models/User.js';
import Author from './models/Author.js';
import Book,{GENRES} from './models/Book.js';
import {requireAuth,requireRole,validateId} from './middleware/auth.js';

const app=express();
const PORT=Number(process.env.PORT)||3000;
const CLIENT_ORIGIN=process.env.CLIENT_ORIGIN||'http://localhost:5173';
const MONGODB_URI=process.env.MONGODB_URI||'mongodb://127.0.0.1:27017/readinglist';
const JWT_SECRET=process.env.JWT_SECRET||'';
class HttpError extends Error{constructor(status,message,details){super(message);this.status=status;this.details=details;}}
// 1. CORS handles browser preflight before authentication; 2. JSON parses request bodies.
app.use(cors({origin:CLIENT_ORIGIN,allowedHeaders:['Content-Type','Authorization'],methods:['GET','POST','PUT','PATCH','DELETE','OPTIONS']}));
app.use(express.json());
// 3. Log only method, URL, status and duration after the response completes.
app.use((req,res,next)=>{const start=Date.now();res.on('finish',()=>console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${Date.now()-start}ms`));next();});
const validEmail=s=>typeof s==='string'&&/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());
let dummyPasswordHash;
function tokenFor(user){return jwt.sign({sub:user.id,role:user.role},JWT_SECRET,{algorithm:'HS256',expiresIn:process.env.JWT_EXPIRES_IN||'1h'});}
function translate(err){
 if(err instanceof HttpError)return {status:err.status,body:{error:err.message,...(err.details?{details:err.details}:{})}};
 if(err?.name==='ValidationError')return {status:400,body:{error:'Validation failed.',details:Object.values(err.errors).map(e=>e.message)}};
 if(err?.name==='CastError')return {status:400,body:{error:err.message}};
 if(err?.code===11000)return {status:409,body:{error:'A record with this value already exists.'}};
 return null;
}
function handle(err,req,res,next){const out=translate(err);if(out)return res.status(out.status).json(out.body);next(err);}
function publicUser(user){return user.toJSON();}
function validPassword(p){return typeof p==='string'&&p.length>=8&&Buffer.byteLength(p,'utf8')<=72;}
function escapeRegex(s){return s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');}
function pickBook(body,replace=false){const out={};for(const k of ['title','author','year','genre','read','rating','tags'])if(Object.hasOwn(body||{},k))out[k]=body[k];if(replace){for(const k of ['title','author','year'])if(!Object.hasOwn(out,k))out[k]=undefined;for(const [k,v] of Object.entries({genre:'other',read:false,rating:null,tags:[]}))if(!Object.hasOwn(out,k))out[k]=v;}return out;}
function pickAuthor(body){const out={};for(const k of ['name','born'])if(Object.hasOwn(body||{},k))out[k]=body[k];return out;}
async function checkAuthor(id){if(!mongoose.isObjectIdOrHexString(String(id??''))||!(await Author.findById(id)))throw new HttpError(400,'Author must be the id of an existing author.');}

// Public authentication routes are deliberately registered before protected prefixes.
app.post('/api/auth/register',async(req,res)=>{
 const {email,password}=req.body||{};
 if(!validEmail(email)||!validPassword(password))throw new HttpError(400,'A valid email and a password of 8 to 72 bytes are required.');
 const passwordHash=await bcrypt.hash(password,12);
 const user=new User({email:email.trim().toLowerCase(),passwordHash,role:'user'});
 await user.save();res.status(201).json(publicUser(user));
});
app.post('/api/auth/login',async(req,res)=>{
 const {email,password}=req.body||{};
 if(typeof email!=='string'||typeof password!=='string')throw new HttpError(400,'Email and password must be strings.');
 const user=await User.findOne({email:email.trim().toLowerCase()}).select('+passwordHash');
 const matches=await bcrypt.compare(password,user?.passwordHash||dummyPasswordHash);
 if(!user||!matches){res.set('WWW-Authenticate','Bearer');return res.status(401).json({error:'Invalid email or password.'});}
 res.status(200).json({token:tokenFor(user),user:publicUser(user)});
});
// Authentication applies to all later /api/me, /api/books and /api/authors routes.
app.use('/api/me',requireAuth);
app.get('/api/me',(req,res)=>res.json(publicUser(req.user)));
app.use('/api/books',requireAuth);
app.use('/api/authors',requireAuth);

// Authors: authenticated users may list/read/create; only admins may update/delete.
app.get('/api/authors',async(req,res)=>res.json(await Author.find().collation({locale:'en',strength:2}).sort({name:1})));
app.get('/api/authors/:id',validateId,async(req,res)=>{const a=await Author.findById(req.params.id);if(!a)throw new HttpError(404,'Author not found.');res.json(a);});
app.post('/api/authors',async(req,res)=>{const a=new Author(pickAuthor(req.body));await a.save();res.location(`/api/authors/${a.id}`).status(201).json(a);});
app.patch('/api/authors/:id',validateId,requireRole('admin'),async(req,res)=>{const a=await Author.findById(req.params.id);if(!a)throw new HttpError(404,'Author not found.');Object.assign(a,pickAuthor(req.body));await a.save();res.json(a);});
app.delete('/api/authors/:id',validateId,requireRole('admin'),async(req,res)=>{const a=await Author.findById(req.params.id);if(!a)throw new HttpError(404,'Author not found.');if(await Book.exists({author:a._id}))throw new HttpError(409,'This author cannot be deleted while books still reference them.');await a.deleteOne();res.status(204).end();});

// Every book database operation is scoped to req.user._id. Request body owner is ignored.
app.get('/api/books',async(req,res)=>{
 const allowed=['genre','read','author','tag','q','sort','order','limit','page'];for(const k of Object.keys(req.query)){if(!allowed.includes(k)||Array.isArray(req.query[k]))throw new HttpError(400,`Invalid or repeated query parameter: ${k}.`);}
 const q=req.query,limit=q.limit===undefined?10:Number(q.limit),page=q.page===undefined?1:Number(q.page);
 if(q.genre!==undefined&&!GENRES.includes(q.genre))throw new HttpError(400,'Invalid genre filter.');
 if(q.read!==undefined&&!['true','false'].includes(q.read))throw new HttpError(400,'Read must be true or false.');
 if(q.author!==undefined&&!mongoose.isObjectIdOrHexString(q.author))throw new HttpError(400,'Invalid author id.');
 if(q.sort!==undefined&&!['title','year','rating','createdAt'].includes(q.sort))throw new HttpError(400,'Invalid sort field.');
 if(q.order!==undefined&&!['asc','desc'].includes(q.order))throw new HttpError(400,'Invalid sort order.');
 if(!Number.isInteger(limit)||limit<1||limit>50||!Number.isInteger(page)||page<1)throw new HttpError(400,'Invalid page or limit.');
 const filter={owner:req.user._id};if(q.genre)filter.genre=q.genre;if(q.read!==undefined)filter.read=q.read==='true';if(q.author)filter.author=q.author;if(q.tag)filter.tags=q.tag.trim().toLowerCase();if(q.q)filter.title={$regex:escapeRegex(q.q),$options:'i'};
 const sortField=q.sort||'createdAt',sort={[sortField]:q.order==='desc'?-1:1,_id:1};
 const [books,total]=await Promise.all([Book.find(filter).sort(sort).skip((page-1)*limit).limit(limit).populate('author','name'),Book.countDocuments(filter)]);
 res.set('X-Total-Count',String(total)).json(books);
});
app.get('/api/books/:id',validateId,async(req,res)=>{const b=await Book.findOne({_id:req.params.id,owner:req.user._id}).populate('author','name');if(!b)throw new HttpError(404,'Book not found.');res.json(b);});
app.post('/api/books',async(req,res)=>{const data=pickBook(req.body);await checkAuthor(data.author);const b=new Book({...data,owner:req.user._id});await b.save();await b.populate('author','name');res.location(`/api/books/${b.id}`).status(201).json(b);});
app.put('/api/books/:id',validateId,async(req,res)=>{const b=await Book.findOne({_id:req.params.id,owner:req.user._id});if(!b)throw new HttpError(404,'Book not found.');const data=pickBook(req.body,true);await checkAuthor(data.author);Object.assign(b,data);await b.save();await b.populate('author','name');res.json(b);});
app.patch('/api/books/:id',validateId,async(req,res)=>{const b=await Book.findOne({_id:req.params.id,owner:req.user._id});if(!b)throw new HttpError(404,'Book not found.');const data=pickBook(req.body);if(Object.hasOwn(data,'author'))await checkAuthor(data.author);Object.assign(b,data);await b.save();await b.populate('author','name');res.json(b);});
app.delete('/api/books/:id',validateId,async(req,res)=>{const b=await Book.findOne({_id:req.params.id,owner:req.user._id});if(!b)throw new HttpError(404,'Book not found.');await b.deleteOne();res.status(204).end();});
app.get('/api/stats',async(req,res)=>{const [s]=await Book.aggregate([{$match:{owner:req.user._id}},{$facet:{summary:[{$group:{_id:null,total:{$sum:1},read:{$sum:{$cond:['$read',1,0]}},averageRating:{$avg:'$rating'}}}],genres:[{$group:{_id:'$genre',count:{$sum:1}}},{$sort:{_id:1}}]}}]);const x=s.summary[0]||{total:0,read:0,averageRating:null};res.json({total:x.total,read:x.read,unread:x.total-x.read,averageRating:x.averageRating==null?null:Math.round(x.averageRating*10)/10,byGenre:Object.fromEntries(s.genres.map(g=>[g._id,g.count]))});});
app.use('/api',(req,res)=>res.status(404).json({error:'Not found'}));
// Malformed JSON receives a JSON 400 rather than Express HTML.
app.use((err,req,res,next)=>{if(err instanceof SyntaxError&&err.status===400&&'body'in err)return res.status(400).json({error:'Malformed JSON body.'});next(err);});
app.use((err,req,res,next)=>{const translated=translate(err);if(translated)return res.status(translated.status).json(translated.body);next(err);});
// Final four-parameter error middleware does not expose internal details.
app.use((err,req,res,next)=>{console.error('Server error:',err.message);res.status(500).json({error:'Something went wrong.'});});

async function start(){if(JWT_SECRET.length<32){console.error('JWT_SECRET must be set and contain at least 32 characters.');process.exit(1);}try{dummyPasswordHash=await bcrypt.hash('constant-time-dummy-password',12);await mongoose.connect(MONGODB_URI,{serverSelectionTimeoutMS:5000});await Promise.all([User.init(),Author.init(),Book.init()]);app.listen(PORT,()=>console.log(`Server listening on http://localhost:${PORT}`));}catch(err){console.error('Could not connect to MongoDB:',err.message);process.exit(1);}}
start();
