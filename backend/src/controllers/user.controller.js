const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const User = require('../models/user.model');
const {uploadOnCloudinary,cleanupAvatar,legacyPublicId} = require('../utils/cloudinary');
const v = require('../utils/validation');
const {hashToken,verifyToken,setCookies,clearCookies} = require('../utils/session');
const ok = (res,status,data,message) => res.status(status).json(new ApiResponse(status,data,message));
const fileFrom = req => req.files?.avatar?.[0];
const publicUser = user => user.toJSON();
const versionFilter = user => user.tokenVersion ? {tokenVersion:user.tokenVersion} : {$or:[{tokenVersion:0},{tokenVersion:{$exists:false}}]};
async function issueSession(user, previousHash) {
  const accessToken = user.generateAccessToken();
  const refreshToken = user.generateRefreshToken();
  const filter = {_id:user._id,...versionFilter(user)};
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
  if (await User.exists({$or:[{email},{username}]})) throw new ApiError(409,'Username or email already exists. Please log in.');
  if (!fileFrom(req)) throw new ApiError(400,'Avatar is required');
  const avatar = await uploadOnCloudinary(fileFrom(req));
  let user;
  try {
    user = await User.create({username,email,fullname,password,avatar:avatar.secure_url,avatarPublicId:avatar.public_id});
  } catch (error) { await cleanupAvatar(avatar.public_id); throw error; }
  return ok(res,201,publicUser(user),'Account created successfully. You can now log in.');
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
  const user = await User.findOne(filter).select('+password +tokenVersion');
  if (!user || !await user.isPasswordMatch(pass)) throw new ApiError(401,'Invalid credentials');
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
  const user = await User.findById(decoded._id).select('+tokenVersion');
  if (!user || (user.tokenVersion || 0) !== decoded.version) throw new ApiError(401,'Invalid or revoked refresh token');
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
module.exports = {registerUser,loginUser,logoutUser,refreshAccessToken,changeUserPassword,getCurrentUser,updateAccountDetails,updateUserAvatar};
