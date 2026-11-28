const ApiError = require('../utils/ApiError');
module.exports = (err,req,res,next) => {
  if (res.headersSent) return next(err);
  let statusCode = 500, message = 'Internal Server Error', errors = [];
  if (err instanceof ApiError) { statusCode = err.statusCode; message = err.message; errors = err.errors || []; }
  else if (err.code === 11000) { statusCode = 409; message = 'Username or email already exists'; }
  else if (err.name === 'ValidationError') { statusCode = 400; message = 'Validation failed'; errors = Object.values(err.errors || {}).map(e => ({field:e.path,message:`Invalid ${e.path}`})); }
  else if (err.name === 'CastError') { statusCode = 400; message = 'Invalid identifier or value'; }
  else if (err.name === 'VersionError') { statusCode = 409; message = 'Resource changed; please retry'; }
  else if (err.name === 'MulterError') { statusCode = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400; message = err.code === 'LIMIT_FILE_SIZE' ? 'Avatar exceeds the 10 MB limit' : 'Invalid file upload'; }
  else if (err.type === 'entity.parse.failed') { statusCode = 400; message = 'Invalid JSON body'; }
  else if (err.type === 'entity.too.large') { statusCode = 413; message = 'Request body is too large'; }
  else if (err.status === 400) { statusCode = 400; message = 'Invalid request'; }
  if (statusCode >= 500) console.error('API failure:', {name:err.name,code:err.code,statusCode});
  return res.status(statusCode).json({success:false,message,errors,data:null});
};
