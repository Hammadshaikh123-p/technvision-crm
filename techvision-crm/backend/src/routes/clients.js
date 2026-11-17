import {Router} from 'express';
import mongoose from 'mongoose';
import Client from '../models/Client.js';
import {requireAuth} from '../middleware/auth.js';

const router = Router();

router.use(requireAuth);

// Only Admin can manage clients
function requireAdmin(req, res, next) {
  if (req.auth.role !== 'admin') {
    return res.status(403).json({
      message: 'Access denied. Admin permission required.'
    });
  }

  next();
}

router.use(requireAdmin);

router.get('/',async(req,res,next)=>{try{res.json(await Client.find({organizationId:req.auth.organizationId}).sort({createdAt:-1}).limit(100))}catch(e){next(e)}});
router.post('/',async(req,res,next)=>{try{const {name,email,phone,company}=req.body;if(typeof name!=='string'||!name.trim())return res.status(400).json({message:'Client name required'});const client=await Client.create({organizationId:req.auth.organizationId,name:name.trim(),email,phone,company});res.status(201).json(client)}catch(e){next(e)}});
router.patch('/:id',async(req,res,next)=>{try{if(!mongoose.isValidObjectId(req.params.id))return res.status(400).json({message:'Invalid ID'});const updates={};for(const key of ['name','email','phone','company','status'])if(Object.hasOwn(req.body,key))updates[key]=req.body[key];const client=await Client.findOneAndUpdate({_id:req.params.id,organizationId:req.auth.organizationId},{$set:updates},{new:true,runValidators:true});if(!client)return res.status(404).json({message:'Not found'});res.json(client)}catch(e){next(e)}});
router.delete('/:id',async(req,res,next)=>{try{if(!mongoose.isValidObjectId(req.params.id))return res.status(400).json({message:'Invalid ID'});const client=await Client.findOneAndDelete({_id:req.params.id,organizationId:req.auth.organizationId});res.status(client?200:404).json({message:client?'Deleted':'Not found'})}catch(e){next(e)}});
export default router;
