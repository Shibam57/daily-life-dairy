const cloudinary = require('cloudinary').v2;
const ApiError = require('./ApiError');
const validateImage = require('./imageValidation');
function configure() {
  const {CLOUDINARY_CLOUD_NAME:cloud_name,CLOUDINARY_API_KEY:api_key,CLOUDINARY_API_SECRET:api_secret} = process.env;
  if (!cloud_name || !api_key || !api_secret) throw new ApiError(503,'Image storage is not configured');
  cloudinary.config({cloud_name,api_key,api_secret,secure:true});
}
async function uploadOnCloudinary(file) {
  validateImage(file); configure();
  try {
    const result = await new Promise((resolve,reject) => {
      const stream = cloudinary.uploader.upload_stream({resource_type:'image',folder:'lifediary/avatars',timeout:30000},(err,result)=>err?reject(err):resolve(result));
      stream.on('error',reject); stream.end(file.buffer);
    });
    if (!result?.secure_url || !result?.public_id) throw new Error('Invalid upload response');
    return result;
  } catch { throw new ApiError(502,'Avatar upload failed; please retry'); }
}
async function deleteFromCloudinary(publicId) {
  if (!publicId) return;
  configure();
  return cloudinary.uploader.destroy(publicId,{resource_type:'image',invalidate:true});
}
async function cleanupAvatar(publicId) {
  try { await deleteFromCloudinary(publicId); } catch { console.warn('Avatar cleanup failed; manual cleanup may be needed'); }
}
function legacyPublicId(url) {
  try {
    const u = new URL(url);
    const prefix = `/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload/`;
    if (u.protocol !== 'https:' || u.hostname !== 'res.cloudinary.com' || !u.pathname.startsWith(prefix)) return;
    const match = /^v\d+\/(.+)\.[a-zA-Z0-9]+$/.exec(u.pathname.slice(prefix.length));
    if (match) return decodeURIComponent(match[1]);
  } catch { /* no safe legacy ID */ }
}
module.exports = {uploadOnCloudinary,deleteFromCloudinary,cleanupAvatar,legacyPublicId};
