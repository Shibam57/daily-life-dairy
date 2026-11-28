const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const ApiError = require('../src/utils/ApiError');
const owner = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const noteId = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const other = 'cccccccccccccccccccccccc';
// Stub persistence and external providers, not the actual controllers/validation.
function stub(path,exports){const id=require.resolve(path);require.cache[id]={id,filename:id,loaded:true,exports};}
const data = {}, userModel = {}, mail = {send:async()=>{}}, cloud = {uploadOnCloudinary:async()=>({secure_url:'https://example.test/avatar',public_id:'avatar'}),cleanupAvatar:async()=>{},legacyPublicId:()=>undefined};
const hashToken = token=>crypto.createHash('sha256').update(token).digest('hex');
const session = {hashToken,verifyToken:(token,type)=>{if(token==='bad'||!token)throw new ApiError(401,'invalid');return {_id:owner,version:0,type};},setCookies:(res,tokens)=>{res.tokens=tokens;},clearCookies:res=>{res.cleared=true;}};
stub('../src/models/data.model',data);stub('../src/models/user.model',userModel);stub('../src/utils/cloudinary',cloud);stub('../src/utils/sendEmail',(...args)=>mail.send(...args));stub('../src/utils/session',session);
const notes=require('../src/controllers/note.controller');const users=require('../src/controllers/user.controller');const auth=require('../src/middlewares/auth.middleware');
function query(value){return {select(){return this;},populate(){return this;},sort(){return this;},skip(){return this;},limit(){return this;},then(resolve,reject){return Promise.resolve(value).then(resolve,reject);}};}
async function run(handler,req={}){const res={status(n){this.code=n;return this;},json(b){this.body=b;return this;}};let error;await handler({user:{_id:owner,tokenVersion:0},params:{noteId},query:{},body:{},...req},res,e=>error=e);return {res,error};}
function fakeUser(overrides={}){return {_id:owner,username:'testuser',email:'user@example.test',isVerified:true,tokenVersion:0,isPasswordMatch:async p=>p==='password',toJSON(){return {_id:this._id,username:this.username};},generateAccessToken:()=> 'access',generateRefreshToken:()=> 'rotated-refresh',...overrides};}
test('single note lookup is owner-scoped and does not expose another note',async()=>{
  data.findOne=filter=>{assert.deepEqual(filter,{_id:noteId,owner});return query(null);};
  assert.equal((await run(notes.getSingleNote)).error.statusCode,404);
});
test('all note mutations are scoped to authenticated owner',async()=>{
  data.findOneAndUpdate=(filter,update)=>{assert.deepEqual(filter,{_id:noteId,owner});assert.ok(update.$set);return null;};
  data.findOneAndDelete=filter=>{assert.deepEqual(filter,{_id:noteId,owner});return null;};
  for(const [handler,body] of [[notes.updateNote,{title:'Title'}],[notes.updateNotePinned,{isPinned:false}],[notes.deleteNote,{}]]) assert.equal((await run(handler,{body})).error.statusCode,404);
});
test('partial note update retains omitted fields and false pin',async()=>{
  data.findOneAndUpdate=(filter,update,options)=>{assert.deepEqual(update,{$set:{isPinned:false}});assert.equal(options.runValidators,true);return {isPinned:false};};
  assert.equal((await run(notes.updateNote,{body:{isPinned:false,owner:other}})).res.code,200);
});
test('malformed note IDs, booleans and empty updates are rejected',async()=>{
  assert.equal((await run(notes.getSingleNote,{params:{noteId:'x'}})).error.statusCode,400);
  assert.equal((await run(notes.updateNotePinned,{body:{isPinned:'false'}})).error.statusCode,400);
  assert.equal((await run(notes.updateNote)).error.statusCode,400);
});
test('empty note list succeeds and search input is escaped',async()=>{
  data.find=filter=>{assert.equal(filter.owner,owner);assert.equal(filter.$or[0].title.$regex,'\\.\\*');return query([]);};
  const {res}=await run(notes.searchNotes,{query:{query:'.*'}});assert.equal(res.code,200);assert.deepEqual(res.body.data,[]);
  assert.equal((await run(notes.getAllNotes,{query:{limit:1000}})).error.statusCode,400);
});
test('login rejects missing or object inputs and ambiguous identifiers must match',async()=>{
  assert.equal((await run(users.loginUser,{body:{password:'password'}})).error.statusCode,400);
  assert.equal((await run(users.loginUser,{body:{username:{$ne:null},password:'password'}})).error.statusCode,400);
  userModel.findOne=filter=>{assert.deepEqual(filter,{username:'testuser',email:'other@example.test'});return query(null);};
  assert.equal((await run(users.loginUser,{body:{username:'testuser',email:'other@example.test',password:'password'}})).error.statusCode,401);
});
test('login stores a refresh hash and returns tokens and public user',async()=>{
  userModel.findOne=()=>query(fakeUser());
  userModel.updateOne=(filter,update)=>{assert.equal(filter.isVerified,true);assert.equal(update.$set.refreshToken,hashToken('rotated-refresh'));return {matchedCount:1};};
  const {res}=await run(users.loginUser,{body:{username:'testuser',password:'password'}});assert.equal(res.code,200);assert.equal(res.body.data.refreshToken,'rotated-refresh');assert.ok(!('password' in res.body.data.user));
});
test('refresh is an atomic compare-and-swap and reuse is rejected',async()=>{
  userModel.findById=()=>query(fakeUser());let stored=hashToken('original-refresh');
  userModel.updateOne=(filter,update)=>{assert.equal(filter.refreshToken,hashToken('original-refresh'));if(filter.refreshToken!==stored)return {matchedCount:0};stored=update.$set.refreshToken;return {matchedCount:1};};
  const req={body:{refreshToken:'original-refresh'}};
  assert.equal((await run(users.refreshAccessToken,req)).res.body.data.refreshToken,'rotated-refresh');
  assert.equal((await run(users.refreshAccessToken,req)).error.statusCode,401);
});
test('logout revokes tokens and clears cookies',async()=>{
  userModel.updateOne=(filter,update)=>{assert.deepEqual(update,{$unset:{refreshToken:1},$inc:{tokenVersion:1}});return {matchedCount:1};};
  const {res}=await run(users.logoutUser,{get:()=>'Bearer token'});assert.equal(res.code,200);assert.equal(res.cleared,true);
});
test('unverified accounts and revoked access tokens are denied',async()=>{
  for(const state of [{isVerified:false},{tokenVersion:1}]){
    userModel.findById=()=>query(fakeUser(state));const {error}=await run(auth,{get:()=> 'Bearer token'});assert.equal(error.statusCode,401);
  }
});
test('verification requires an unexpired token and atomically removes it',async()=>{
  userModel.findOneAndUpdate=(filter,update)=>{assert.equal(filter.verificationToken,hashToken('a'.repeat(64)));assert.ok(filter.verificationTokenExpiresAt.$gt instanceof Date);assert.equal(filter.isVerified,false);assert.equal(update.$unset.verificationToken,1);return null;};
  assert.equal((await run(users.verifyEmail,{params:{token:'a'.repeat(64)}})).error.statusCode,400);
});
test('registration retry only resends for matching pending credentials',async()=>{
  userModel.findOne=()=>query(fakeUser({isVerified:false}));let mailCount=0;mail.send=async()=>{mailCount++;};process.env.CLIENT_URL='http://localhost:5173';
  userModel.findOneAndUpdate=(filter,update)=>{assert.equal(filter.isVerified,false);assert.ok(update.$set.verificationTokenExpiresAt instanceof Date);assert.equal(Object.keys(update.$set).length,2);return fakeUser({isVerified:false});};
  const body={username:'testuser',fullname:'Test User',email:'user@example.test',password:'password'};
  assert.equal((await run(users.registerUser,{body:{...body,password:'wrongpass'}})).error.statusCode,409);
  assert.equal((await run(users.registerUser,{body})).res.code,200);assert.equal(mailCount,1);
});
test('avatar update cannot target another user',async()=>{
  assert.equal((await run(users.updateUserAvatar,{params:{userId:other}})).error.statusCode,403);
});

test('logout supports a valid refresh token when access is expired and clears stale cookies',async()=>{
  let count=0;userModel.updateOne=(filter)=>{count++;assert.equal(filter.refreshToken,hashToken('original-refresh'));return {matchedCount:1};};
  assert.equal((await run(users.logoutUser,{get:()=> 'Bearer bad',cookies:{refreshToken:'original-refresh'}})).res.cleared,true);
  assert.equal((await run(users.logoutUser,{get:()=> 'Bearer bad',cookies:{refreshToken:'bad'}})).res.cleared,true);assert.equal(count,1);
});

test('new registrations explicitly require verification even if email delivery fails',async()=>{
  userModel.findOne=()=>query(null);
  userModel.exists=async()=>false;
  userModel.create=async values=>{assert.equal(values.isVerified,false);assert.match(values.verificationToken,/^[a-f0-9]{64}$/);return fakeUser(values);};
  mail.send=async()=>{throw new ApiError(502,'mail unavailable');};
  const body={username:'testuser',fullname:'Test User',email:'user@example.test',password:'password'};
  assert.equal((await run(users.registerUser,{body,files:{avatar:[{}]}})).error.statusCode,502);
});
test('accidentally verified pending accounts cannot log in or refresh or access private routes',async()=>{
  const pending=fakeUser({verificationToken:'a'.repeat(64)});
  userModel.findOne=()=>query(pending);userModel.findById=()=>query(pending);
  assert.equal((await run(users.loginUser,{body:{username:'testuser',password:'password'}})).error.statusCode,403);
  assert.equal((await run(users.refreshAccessToken,{body:{refreshToken:'original-refresh'}})).error.statusCode,401);
  assert.equal((await run(auth,{get:()=> 'Bearer token'})).error.statusCode,401);
});
test('matching registration retry recovers wrongly verified pending account and revokes old sessions',async()=>{
  const pending=fakeUser({verificationToken:'a'.repeat(64)});
  userModel.findOne=()=>query(pending);mail.send=async()=>{};
  userModel.findOneAndUpdate=(filter,update)=>{
    assert.equal(filter.isVerified,true);assert.equal(filter.verificationToken,pending.verificationToken);
    assert.equal(update.$set.isVerified,false);assert.equal(update.$inc.tokenVersion,1);assert.equal(update.$unset.refreshToken,1);
    return fakeUser({isVerified:false});
  };
  const body={username:'testuser',fullname:'Test User',email:'user@example.test',password:'password'};
  assert.equal((await run(users.registerUser,{body})).res.code,200);
});
