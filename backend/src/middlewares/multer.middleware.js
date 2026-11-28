const multer = require('multer');
const ApiError = require('../utils/ApiError');
const allowed = new Set(['image/jpeg','image/png','image/gif','image/webp']);
module.exports = multer({storage:multer.memoryStorage(),limits:{fileSize:10*1024*1024,files:1,fields:12,fieldSize:8192,parts:14},fileFilter(req,file,cb){
  if (!allowed.has(file.mimetype)) return cb(new ApiError(400,'Avatar must be JPEG, PNG, GIF or WebP'));
  cb(null,true);
}});
