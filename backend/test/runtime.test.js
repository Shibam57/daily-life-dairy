const test = require('node:test');
const assert = require('node:assert/strict');
let installed=true;
try { for(const name of ['express','mongoose','bcrypt','jsonwebtoken','multer','cloudinary','cors','cookie-parser']) require.resolve(name); } catch { installed=false; }
const opts={skip:installed?false:'Run npm ci to install runtime dependencies'};
test('real JWT signing, token type isolation and cookie settings',opts,()=>{
  process.env.ACCESS_TOKEN_SECRET='a'.repeat(48);process.env.REFRESH_TOKEN_SECRET='b'.repeat(48);process.env.NODE_ENV='development';
  const session=require('../src/utils/session');const user={_id:'aaaaaaaaaaaaaaaaaaaaaaaa',tokenVersion:0};
  const first=session.signToken(user,'refresh');const next=session.signToken(user,'refresh');assert.notEqual(first,next);
  assert.equal(session.verifyToken(first,'refresh')._id,user._id);assert.throws(()=>session.verifyToken(first,'access'),{statusCode:401});
  assert.equal(session.cookieOptions().secure,false);assert.equal(session.duration('15m'),900000);
});
test('real Express API returns JSON 404 and denies unauthorized requests',opts,async()=>{
  process.env.CLIENT_URL='http://localhost:5173';process.env.CORS_ORIGIN='http://localhost:5173';
  const app=require('../src/app');const server=app.listen(0,'127.0.0.1');
  try {await new Promise((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject);});const base=`http://127.0.0.1:${server.address().port}`;
    let response=await fetch(`${base}/api/v1/health`);assert.equal(response.status,200);
    response=await fetch(`${base}/api/v1/users/verify-email/old-token`);assert.equal(response.status,404);
    response=await fetch(`${base}/api/v1/unknown`);assert.equal(response.status,404);assert.equal((await response.json()).success,false);
    response=await fetch(`${base}/api/v1/notes/get-notes`);assert.equal(response.status,401);
    response=await fetch(`${base}/api/v1/users/login`,{method:'POST',headers:{'Content-Type':'application/json','Origin':'https://untrusted.example'},body:'{}'});assert.equal(response.status,403);
    response=await fetch(`${base}/api/v1/users/login`,{method:'POST',headers:{'Content-Type':'application/json'},body:'{'});assert.equal(response.status,400);
  } finally {await new Promise(resolve=>server.close(resolve));}
});
test('real Mongoose schema excludes secrets and validates notes',opts,async()=>{
  const User=require('../src/models/user.model');const Data=require('../src/models/data.model');
  const user=new User({username:'testuser',email:'test@example.test',fullname:'Test User',password:'password',refreshToken:'hash',verificationToken:'hash',tokenVersion:1});
  for(const field of ['isVerified','verificationToken','verificationTokenExpiresAt']) assert.equal(User.schema.path(field),undefined);
  for(const field of ['password','refreshToken','verificationToken','tokenVersion']) assert.ok(!(field in user.toJSON()));
  assert.ok(new Data({title:'a',description:'',owner:user._id}).validateSync());
});
