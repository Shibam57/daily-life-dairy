const ApiError = require('../utils/ApiError');
const User = require('../models/user.model');
const asyncHandler = require('../utils/asyncHandler');
const { accountVerified } = require('../utils/accountVerification');
const { verifyToken } = require('../utils/session');
module.exports = asyncHandler(async (req,res,next) => {
  const header = req.get('Authorization');
  const token = header ? /^Bearer\s+(\S+)$/i.exec(header)?.[1] : req.cookies?.accessToken;
  const decoded = verifyToken(token,'access');
  const user = await User.findById(decoded._id).select('+tokenVersion +verificationToken');
  if (!accountVerified(user) || (user.tokenVersion || 0) !== decoded.version) throw new ApiError(401,'Invalid or revoked access token');
  req.user = user;
  next();
});
