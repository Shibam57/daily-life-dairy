const crypto = require('node:crypto');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const User = require('../models/user.model');
const {uploadOnCloudinary,cleanupAvatar,legacyPublicId} = require('../utils/cloudinary');
const sendEmail = require('../utils/sendEmail');
const v = require('../utils/validation');
const {hashToken,verifyToken,setCookies,clearCookies} = require('../utils/session');
const ok = (res,status,data,message) => res.status(status).json(new ApiResponse(status,data,message));
const fileFrom = req => req.files?.avatar?.[0];
const publicUser = user => user.toJSON();
const {accountVerified} = require('../utils/accountVerification');
const versionFilter = user => user.tokenVersion ? {tokenVersion:user.tokenVersion} : {$or:[{tokenVersion:0},{tokenVersion:{$exists:false}}]};
function verification() {
  const raw = crypto.randomBytes(32).toString('hex');
  return {raw,hash:hashToken(raw),expiresAt:new Date(Date.now()+24*60*60*1000)};
}
async function sendVerification(user, raw) {
  const base = process.env.CLIENT_URL?.replace(/\/+$/,'');
  if (!base) throw new ApiError(503,'Verification URL is not configured');
  const url = `${base}/verify-email/${raw}`;
  const escaped = url.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  await sendEmail({to:user.email,subject:'Verify your LifeDiary email',text:`Verify your email within 24 hours: ${url}`,html:`<h2>Welcome to LifeDiary</h2><p>Verify your email within 24 hours.</p><p><a href="${escaped}">Verify email</a></p>`});
}
async function issueSession(user, previousHash) {
  const accessToken = user.generateAccessToken();
  const refreshToken = user.generateRefreshToken();
  const filter = {_id:user._id,isVerified:true,verificationToken:null,...versionFilter(user)};
  if (previousHash !== undefined) filter.refreshToken = previousHash;
  const result = await User.updateOne(filter,{$set:{refreshToken:hashToken(refreshToken)}});
  if (result.matchedCount !== 1) throw new ApiError(401,'Session expired or already used; please log in again');
  return {accessToken,refreshToken};
}
const registerUser = asyncHandler(async(req,res) => {
  const body = req.body || {};
  const username = v.text(body.username,'Username',3,50);
  const email = v.email(body.email);
  const fullname = v.text(body.fullname,'Full name',3,100);
  const password = v.password(body.password);
  const existing = await User.findOne({email}).select('+password +verificationToken');
  if (existing) {
    if (accountVerified(existing) || existing.username !== username || !await existing.isPasswordMatch(password)) throw new ApiError(409,'Username or email already exists');
    const token = verification();
    const filter = {_id:existing._id,isVerified:existing.isVerified === true};
    const update = {$set:{verificationToken:token.hash,verificationTokenExpiresAt:token.expiresAt}};
    // Recover accounts accidentally marked verified while a verification token remains.
    if (existing.isVerified === true) {
      filter.verificationToken = existing.verificationToken;
      update.$set.isVerified = false;
      update.$unset = {refreshToken:1};
      update.$inc = {tokenVersion:1};
    }
    const pending = await User.findOneAndUpdate(filter,update,{new:true});
    if (!pending) throw new ApiError(409,'Account is already verified');
    await sendVerification(pending,token.raw);
    return ok(res,200,publicUser(pending),'Account exists but not verified. New verification email sent.');
  }
  if (await User.exists({username})) throw new ApiError(409,'Username or email already exists');
  if (!fileFrom(req)) throw new ApiError(400,'Avatar is required');
  const avatar = await uploadOnCloudinary(fileFrom(req));
  const token = verification();
  let user;
  try {
    user = await User.create({username,email,fullname,password,avatar:avatar.secure_url,avatarPublicId:avatar.public_id,isVerified:false,verificationToken:token.hash,verificationTokenExpiresAt:token.expiresAt});
  } catch (error) { await cleanupAvatar(avatar.public_id); throw error; }
  // Keep a pending account if email delivery fails, so registration can safely be retried.
  await sendVerification(user,token.raw);
  return ok(res,201,publicUser(user),'User registered successfully. Please check your email to verify your account.');
});
const verifyEmail = asyncHandler(async(req,res) => {
  const {token} = req.params;
  if (!/^[a-f0-9]{64}$/i.test(token || '')) throw new ApiError(400,'Invalid or expired token');
  const user = await User.findOneAndUpdate({verificationToken:hashToken(token),verificationTokenExpiresAt:{$gt:new Date()},isVerified:false},{$set:{isVerified:true},$unset:{verificationToken:1,verificationTokenExpiresAt:1}},{new:true});
  if (!user) throw new ApiError(400,'Invalid or expired token');
  return ok(res,200,{},'Email verified successfully');
});
const loginUser = asyncHandler(async(req,res) => {
  const {username,email,password} = req.body || {};
  const pass = v.password(password,'Password',1);
  const hasUsername = username !== undefined && username !== '';
  const hasEmail = email !== undefined && email !== '';
  if (!hasUsername && !hasEmail) throw new ApiError(400,'Username or email is required');
  const filter = {};
  if (hasUsername) filter.username = v.text(username,'Username',3,50);
  if (hasEmail) filter.email = v.email(email);
  const user = await User.findOne(filter).select('+password +tokenVersion +verificationToken');
  if (!user || !await user.isPasswordMatch(pass)) throw new ApiError(401,'Invalid credentials');
  if (!accountVerified(user)) throw new ApiError(403,'Please verify your email before logging in.');
  const tokens = await issueSession(user);
  setCookies(res,tokens);
  return ok(res,200,{user:publicUser(user),...tokens},'User logged in successfully');
});
const logoutUser = asyncHandler(async(req,res) => {
  // Allow logout even after an access token expires. Invalid credentials must
  // never revoke a different user's session, but cookies can always be cleared.
  const header = req.get('Authorization');
  const access = header ? /^Bearer\s+(\S+)$/i.exec(header)?.[1] : req.cookies?.accessToken;
  const refresh = req.body?.refreshToken ?? req.cookies?.refreshToken;
  let filter;
  try {
    const decoded = verifyToken(access,'access');
    filter = {_id:decoded._id,...versionFilter({tokenVersion:decoded.version})};
  } catch (error) {
    if (!(error instanceof ApiError) || error.statusCode !== 401) throw error;
    try {
      const decoded = verifyToken(refresh,'refresh');
      filter = {_id:decoded._id,...versionFilter({tokenVersion:decoded.version}),refreshToken:hashToken(refresh)};
    } catch (refreshError) {
      if (!(refreshError instanceof ApiError) || refreshError.statusCode !== 401) throw refreshError;
    }
  }
  clearCookies(res);
  if (filter) await User.updateOne(filter,{$unset:{refreshToken:1},$inc:{tokenVersion:1}});
  return ok(res,200,null,'User logged out successfully');
});
const refreshAccessToken = asyncHandler(async(req,res) => {
  const incoming = req.body?.refreshToken ?? req.cookies?.refreshToken;
  const decoded = verifyToken(incoming,'refresh');
  const user = await User.findById(decoded._id).select('+tokenVersion +verificationToken');
  if (!accountVerified(user) || (user.tokenVersion || 0) !== decoded.version) throw new ApiError(401,'Invalid or revoked refresh token');
  const tokens = await issueSession(user,hashToken(incoming));
  setCookies(res,tokens);
  return ok(res,200,tokens,'Access token refreshed successfully');
});
const changeUserPassword = asyncHandler(async(req,res) => {
  const {currentPassword,newPassword,confirmNewPassword} = req.body || {};
  const current = v.password(currentPassword,'Current password',1);
  const next = v.password(newPassword,'New password');
  if (next !== confirmNewPassword) throw new ApiError(400,'New password and confirm password do not match');
  const user = await User.findById(req.user._id).select('+password +tokenVersion');
  if (!user || (user.tokenVersion || 0) !== (req.user.tokenVersion || 0)) throw new ApiError(401,'Session expired');
  if (!await user.isPasswordMatch(current)) throw new ApiError(400,'Current password is incorrect');
  if (await user.isPasswordMatch(next)) throw new ApiError(400,'New password must be different');
  const bcrypt = require('bcrypt');
  const hashed = await bcrypt.hash(next,10);
  const changed = await User.updateOne({_id:user._id,password:user.password,...versionFilter(user)},{$set:{password:hashed},$unset:{refreshToken:1},$inc:{tokenVersion:1}});
  if (!changed.matchedCount) throw new ApiError(409,'Password or session changed; please log in again');
  clearCookies(res);
  return ok(res,200,{},'Password changed successfully. Please log in again.');
});
const getCurrentUser = asyncHandler(async(req,res) => ok(res,200,publicUser(req.user),'Current user fetched successfully'));
const updateAccountDetails = asyncHandler(async(req,res) => {
  const {username,fullname} = req.body || {};
  const updates = {};
  if (username !== undefined) updates.username = v.text(username,'Username',3,50);
  if (fullname !== undefined) updates.fullname = v.text(fullname,'Full name',3,100);
  if (!Object.keys(updates).length) throw new ApiError(400,'Username or full name is required');
  const user = await User.findByIdAndUpdate(req.user._id,{$set:updates},{new:true,runValidators:true});
  if (!user) throw new ApiError(404,'User not found');
  return ok(res,200,publicUser(user),'User details updated successfully');
});
const updateUserAvatar = asyncHandler(async(req,res) => {
  const id = v.objectId(req.params.userId,'User ID');
  if (id.toLowerCase() !== String(req.user._id)) throw new ApiError(403,'You may only update your own avatar');
  if (!fileFrom(req)) throw new ApiError(400,'Avatar file is missing');
  const current = await User.findById(id).select('+avatarPublicId');
  if (!current) throw new ApiError(404,'User not found');
  const avatar = await uploadOnCloudinary(fileFrom(req));
  let user;
  try {
    user = await User.findOneAndUpdate({_id:id,avatar:current.avatar ?? {$exists:false}},{$set:{avatar:avatar.secure_url,avatarPublicId:avatar.public_id}},{new:true,runValidators:true});
    if (!user) throw new ApiError(409,'Avatar changed; please retry');
  } catch (error) { await cleanupAvatar(avatar.public_id); throw error; }
  const oldId = current.avatarPublicId || legacyPublicId(current.avatar);
  if (oldId && oldId !== avatar.public_id) await cleanupAvatar(oldId);
  return ok(res,200,publicUser(user),'Avatar updated successfully');
});
module.exports = {registerUser,verifyEmail,loginUser,logoutUser,refreshAccessToken,changeUserPassword,getCurrentUser,updateAccountDetails,updateUserAvatar};
