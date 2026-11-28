const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const { signToken } = require('../utils/session');
const privateFields = ['password','refreshToken','verificationToken','verificationTokenExpiresAt','avatarPublicId','tokenVersion','__v'];
function stripPrivate(doc, ret) { for (const key of privateFields) delete ret[key]; return ret; }
const userSchema = new mongoose.Schema({
  username: {type:String,required:true,trim:true,minlength:3,maxlength:50,unique:true},
  email: {type:String,required:true,unique:true,trim:true,lowercase:true,maxlength:254,match:/^[^\s@]+@[^\s@]+\.[^\s@]+$/},
  fullname: {type:String,required:true,trim:true,minlength:3,maxlength:100},
  avatar: {type:String},
  avatarPublicId: {type:String,select:false},
  password: {type:String,required:true,minlength:6,select:false},
  isVerified: {
    type:Boolean,
    default:false
  },
  verificationToken: {type:String,select:false},
  verificationTokenExpiresAt: {type:Date,select:false},
  refreshToken: {type:String,select:false},
  tokenVersion: {type:Number,default:0,select:false}
}, {timestamps:true,toJSON:{transform:stripPrivate},toObject:{transform:stripPrivate}});
userSchema.index({verificationToken:1},{sparse:true});
userSchema.pre('save', async function () {
  if (this.isModified('password')) this.password = await bcrypt.hash(this.password,10);
});
userSchema.methods.isPasswordMatch = function(password) { return bcrypt.compare(password,this.password); };
userSchema.methods.generateAccessToken = function() { return signToken(this,'access'); };
userSchema.methods.generateRefreshToken = function() { return signToken(this,'refresh'); };
module.exports = mongoose.model('User',userSchema);
