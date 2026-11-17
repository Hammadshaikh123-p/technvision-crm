import mongoose from 'mongoose';
const schema=new mongoose.Schema({organizationId:{type:mongoose.Schema.Types.ObjectId,ref:'Organization',required:true,index:true},name:{type:String,required:true,trim:true},email:{type:String,trim:true,lowercase:true},phone:String,company:String,status:{type:String,enum:['active','inactive'],default:'active'}},{timestamps:true});
schema.index({organizationId:1,createdAt:-1});
export default mongoose.model('Client',schema);
