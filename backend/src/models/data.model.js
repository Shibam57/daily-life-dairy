const mongoose = require('mongoose');
const dataSchema = new mongoose.Schema({
  title:{type:String,required:true,trim:true,minlength:3,maxlength:50},
  description:{type:String,required:true,trim:true,maxlength:50000},
  isPinned:{type:Boolean,default:false},
  owner:{type:mongoose.Schema.Types.ObjectId,ref:'User',required:true,immutable:true}
},{timestamps:true});
dataSchema.index({owner:1,createdAt:-1,_id:-1});
dataSchema.index({owner:1,isPinned:-1,createdAt:-1});
module.exports = mongoose.model('Data',dataSchema);
