const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const ApiError = require('../src/utils/ApiError');
const owner = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const noteId = 'bbbbbbbbbbbbbbbbbbbbbbbb';
const other = 'cccccccccccccccccccccccc';
// Stub persistence and external providers, not the actual controllers/validation.
function stub(path,exports){const id=require.resolve(path);require.cache[id]={id,filename:id,loaded:true,exports};}
const data = {}, userModel = {}, cloud = {uploadOnCloudinary:async()=>({secure_url:'https://example.test/avatar',public_id:'avatar'}),cleanupAvatar:async()=>{},legacyPublicId:()=>undefined};
const hashToken = token=>crypto.createHash('sha256').update(token).digest('hex');
const session = {hashToken,verifyToken:(token,type)=>{if(token==='bad'||!token)throw new ApiError(401,'invalid');return {_id:owner,version:0,type};},setCookies:(res,tokens)=>{res.tokens=tokens;},clearCookies:res=>{res.cleared=true;}};
stub('../src/models/data.model',data);stub('../src/models/user.model',userModel);stub('../src/utils/cloudinary',{uploadOnCloudinary:(...args)=>cloud.uploadOnCloudinary(...args),cleanupAvatar:(...args)=>cloud.cleanupAvatar(...args),legacyPublicId:(...args)=>cloud.legacyPublicId(...args)});stub('../src/utils/session',session);
const notes=require('../src/controllers/note.controller');const users=require('../src/controllers/user.controller');const auth=require('../src/middlewares/auth.middleware');
function query(value){return {select(){return this;},populate(){return this;},sort(){return this;},skip(){return this;},limit(){return this;},then(resolve,reject){return Promise.resolve(value).then(resolve,reject);}};}
async function run(handler,req={}){const res={status(n){this.code=n;return this;},json(b){this.body=b;return this;}};let error;await handler({user:{_id:owner,tokenVersion:0},params:{noteId},query:{},body:{},...req},res,e=>error=e);return {res,error};}
function fakeUser(overrides={}){return {_id:owner,username:'testuser',email:'user@example.test',tokenVersion:0,isPasswordMatch:async p=>p==='password',toJSON(){return {_id:this._id,username:this.username};},generateAccessToken:()=> 'access',generateRefreshToken:()=> 'rotated-refresh',...overrides};}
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
  userModel.updateOne=(filter,update)=>{assert.ok(!Object.hasOwn(filter,"isVerified"));assert.equal(update.$set.refreshToken,hashToken('rotated-refresh'));return {matchedCount:1};};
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
test('missing users and revoked access tokens are denied',async()=>{
  for(const user of [null,fakeUser({tokenVersion:1})]){
    userModel.findById=()=>query(user);const {error}=await run(auth,{get:()=> 'Bearer token'});assert.equal(error.statusCode,401);
  }
});
test('avatar update cannot target another user',async()=>{
  assert.equal((await run(users.updateUserAvatar,{params:{userId:other}})).error.statusCode,403);
});

test('logout supports a valid refresh token when access is expired and clears stale cookies',async()=>{
  let count=0;userModel.updateOne=(filter)=>{count++;assert.equal(filter.refreshToken,hashToken('original-refresh'));return {matchedCount:1};};
  assert.equal((await run(users.logoutUser,{get:()=> 'Bearer bad',cookies:{refreshToken:'original-refresh'}})).res.cleared,true);
  assert.equal((await run(users.logoutUser,{get:()=> 'Bearer bad',cookies:{refreshToken:'bad'}})).res.cleared,true);assert.equal(count,1);
});

const signup = {username:'testuser',fullname:'Test User',email:'user@example.test',password:'password'};
test('registration creates an account without mail or verification fields',async()=>{
  userModel.exists=async filter=>{assert.deepEqual(filter,{$or:[{email:signup.email},{username:signup.username}]});return false;};
  userModel.create=async values=>{assert.deepEqual(values,{...signup,avatar:'https://example.test/avatar',avatarPublicId:'avatar'});return fakeUser(values);};
  const {res,error}=await run(users.registerUser,{body:signup,files:{avatar:[{}]}});
  assert.ifError(error);assert.equal(res.code,201);assert.match(res.body.message,/log in/i);
});
test('duplicate signup is rejected without uploading or changing the account',async()=>{
  userModel.exists=async()=>true; cloud.uploadOnCloudinary=async()=>{throw Error('Unexpected upload');};
  assert.equal((await run(users.registerUser,{body:signup,files:{avatar:[{}]}})).error.statusCode,409);
});
test('new account still requires avatar and valid password',async()=>{
  userModel.exists=async()=>false;
  assert.equal((await run(users.registerUser,{body:signup})).error.statusCode,400);
  assert.equal((await run(users.registerUser,{body:{...signup,password:'x'}})).error.statusCode,400);
});
test('failed database creation cleans up uploaded avatar',async()=>{
  userModel.exists=async()=>false; cloud.uploadOnCloudinary=async()=>({secure_url:'https://example.test/avatar',public_id:'avatar'});
  let cleaned; cloud.cleanupAvatar=async id=>{cleaned=id;};userModel.create=async()=>{throw Error('DB failure');};
  const {error}=await run(users.registerUser,{body:signup,files:{avatar:[{}]}});assert.equal(error.message,'DB failure');assert.equal(cleaned,'avatar');
});
test('legacy pending accounts can log in, refresh and access private routes with valid credentials',async()=>{
  const pending=fakeUser({isVerified:false,verificationToken:'old-hash'});
  userModel.findOne=()=>query(pending);userModel.findById=()=>query(pending);
  userModel.updateOne=(filter,update)=>{assert.ok(!Object.hasOwn(filter,'isVerified'));assert.ok(!Object.hasOwn(filter,'verificationToken'));assert.equal(update.$set.refreshToken,hashToken('rotated-refresh'));return {matchedCount:1};};
  assert.equal((await run(users.loginUser,{body:{username:'testuser',password:'password'}})).res.code,200);
  assert.equal((await run(users.loginUser,{body:{username:'testuser',password:'wrong'}})).error.statusCode,401);
  assert.equal((await run(users.refreshAccessToken,{body:{refreshToken:'original-refresh'}})).res.code,200);
  let allowed=false;await auth({get:()=> 'Bearer token'}, {}, error=>{assert.ifError(error);allowed=true;});assert.equal(allowed,true);
});
