const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const path = require('node:path');
const fs = require('node:fs');
const ApiError = require('./utils/ApiError');
const errorHandler = require('./middlewares/errorHandler');
const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY) app.set('trust proxy',Number(process.env.TRUST_PROXY));
const allowedOrigins = new Set((process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map(x=>x.trim().replace(/\/+$/,'')).filter(Boolean));
if (process.env.CLIENT_URL) allowedOrigins.add(new URL(process.env.CLIENT_URL).origin);
app.use((req,res,next)=>{
  res.set({'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer'});
  if (req.path.startsWith('/api/')) res.set('Cache-Control','no-store');
  const origin = req.get('Origin');
  if (origin && !allowedOrigins.has(origin)) return next(new ApiError(403,'Origin not allowed'));
  // Reject cross-origin browser form submissions even if a cookie is sent.
  if (!['GET','HEAD','OPTIONS'].includes(req.method) && req.get('Sec-Fetch-Site') === 'cross-site' && (!origin || !allowedOrigins.has(origin))) return next(new ApiError(403,'Cross-site request not allowed'));
  next();
});
app.use(cors({origin:(origin,cb)=>cb(null,!origin || allowedOrigins.has(origin)),credentials:true}));
app.use(express.json({limit:'1mb'}));
app.use(express.urlencoded({extended:false,limit:'1mb'}));
app.use(cookieParser());
app.get('/api/v1/health',(req,res)=>res.json({success:true,message:'LifeDiary API is running'}));
app.use('/api/v1/users',require('./routes/user.route'));
app.use('/api/v1/notes',require('./routes/note.route'));
app.use('/api',(req,res,next)=>next(new ApiError(404,'API route not found')));
const backendRoot = path.resolve(__dirname,'..');
const bundledDist = path.join(backendRoot,'frontend','dist');
const distPath = process.env.FRONTEND_DIST ? path.resolve(backendRoot,process.env.FRONTEND_DIST) :
  fs.existsSync(path.join(bundledDist,'index.html')) ? bundledDist : path.resolve(backendRoot,'../frontend/dist');
const index = path.join(distPath,'index.html');
if (fs.existsSync(index)) {
  app.use(express.static(distPath,{setHeaders:(res,file)=>{if (file.endsWith('index.html')) res.set('Cache-Control','no-cache');}}));
  app.get(/.*/,(req,res,next)=>req.accepts('html') && !path.extname(req.path) ? res.set('Cache-Control','no-cache').sendFile(index) : next());
}
app.get('/',(req,res)=>res.json({success:true,message:'LifeDiary API is running'}));
app.use((req,res,next)=>next(new ApiError(404,'Route not found')));
app.use(errorHandler);
module.exports = app;
