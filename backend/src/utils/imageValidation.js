const ApiError = require('./ApiError');
function validateImage(file) {
  const b = file?.buffer;
  if (!Buffer.isBuffer(b) || b.length < 12) throw new ApiError(400,'Invalid image file');
  const type = b[0]===255 && b[1]===216 && b[2]===255 ? 'image/jpeg' :
    b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ? 'image/png' :
    ['GIF87a','GIF89a'].includes(b.toString('ascii',0,6)) ? 'image/gif' :
    b.toString('ascii',0,4)==='RIFF' && b.toString('ascii',8,12)==='WEBP' ? 'image/webp' : null;
  if (!type || type !== file.mimetype) throw new ApiError(400,'Avatar content does not match an allowed image type');
  return type;
}
module.exports = validateImage;
