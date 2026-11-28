const crypto = require('node:crypto');
const jwt = require('jsonwebtoken');
const ApiError = require('./ApiError');
const hashToken = token => crypto.createHash('sha256').update(token).digest('hex');
function duration(value) {
  const match = /^(\d+)(s|m|h|d|w)$/.exec(value || '');
  if (!match) throw new Error('Token expiry must use an explicit unit: s, m, h, d or w');
  const ms = Number(match[1]) * {s:1000,m:60000,h:3600000,d:86400000,w:604800000}[match[2]];
  if (!Number.isSafeInteger(ms) || ms < 1000 || ms > 2147483647000) throw new Error('Invalid token expiry');
  return ms;
}
function signToken(user, type) {
  const access = type === 'access';
  const payload = { _id: String(user._id), type, version: user.tokenVersion || 0 };
  if (access) Object.assign(payload, {username:user.username,email:user.email,fullname:user.fullname});
  return jwt.sign(payload, process.env[access ? 'ACCESS_TOKEN_SECRET' : 'REFRESH_TOKEN_SECRET'], {
    algorithm:'HS256', expiresIn: Math.floor(duration(process.env[access ? 'ACCESS_TOKEN_EXPIRY' : 'REFRESH_TOKEN_EXPIRY'] || (access ? '15m' : '7d')) / 1000), jwtid:crypto.randomUUID()
  });
}
function verifyToken(token, type) {
  if (typeof token !== 'string' || !token || token.length > 8192) throw new ApiError(401, `Invalid ${type} token`);
  let decoded;
  try { decoded = jwt.verify(token, process.env[type === 'access' ? 'ACCESS_TOKEN_SECRET' : 'REFRESH_TOKEN_SECRET'], {algorithms:['HS256']}); }
  catch { throw new ApiError(401, `Invalid or expired ${type} token`); }
  if (!decoded || decoded.type !== type || !/^[a-f0-9]{24}$/i.test(decoded._id || '') || !Number.isSafeInteger(decoded.version) || decoded.version < 0) throw new ApiError(401, `Invalid ${type} token`);
  return decoded;
}
function cookieOptions() {
  const sameSite = (process.env.COOKIE_SAME_SITE || 'lax').toLowerCase();
  return {httpOnly:true,secure:process.env.NODE_ENV === 'production' || sameSite === 'none',sameSite,path:'/'};
}
function setCookies(res, {accessToken,refreshToken}) {
  const options = cookieOptions();
  return res.cookie('accessToken',accessToken,{...options,maxAge:duration(process.env.ACCESS_TOKEN_EXPIRY || '15m')})
    .cookie('refreshToken',refreshToken,{...options,maxAge:duration(process.env.REFRESH_TOKEN_EXPIRY || '7d')});
}
function clearCookies(res) { return res.clearCookie('accessToken',cookieOptions()).clearCookie('refreshToken',cookieOptions()); }
module.exports = {hashToken,duration,signToken,verifyToken,cookieOptions,setCookies,clearCookies};
