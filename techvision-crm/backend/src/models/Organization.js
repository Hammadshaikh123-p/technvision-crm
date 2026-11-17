import mongoose from 'mongoose';
const schema=new mongoose.Schema({name:{type:String,required:true},slug:{type:String,required:true,unique:true},email:String,currency:{type:String,default:'PKR'},status:{type:String,default:'active'}},{timestamps:true});
export default mongoose.model('Organization',schema);
