import mongoose from 'mongoose';
import { publicDocumentTransform } from './transform.js';
const currentYear = new Date().getFullYear();
export const GENRES = ['fiction','non-fiction','science','history','fantasy','other'];
const bookSchema = new mongoose.Schema({
 title:{type:String,required:true,trim:true,minlength:1,maxlength:100},
 author:{type:mongoose.Schema.Types.ObjectId,ref:'Author',required:true},
 owner:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true},
 year:{type:Number,required:true,min:1000,max:currentYear,validate:Number.isInteger},
 genre:{type:String,enum:GENRES,default:'other'}, read:{type:Boolean,default:false},
 rating:{type:Number,default:null,min:1,max:5,validate:{validator(v){return v==null || (Number.isInteger(v) && this.read===true)},message:'A rating is allowed only when the book is read.'}},
 tags:{type:[{type:String,trim:true,lowercase:true,minlength:1,maxlength:20}],default:[],validate:{validator:a=>a.length<=5,message:'At most 5 tags are allowed.'}}
},{timestamps:true,strict:true,toJSON:{transform:publicDocumentTransform}});
bookSchema.index({owner:1,title:1,author:1},{unique:true,collation:{locale:'en',strength:2}});
export default mongoose.model('Book',bookSchema);
