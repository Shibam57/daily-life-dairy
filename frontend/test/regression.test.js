import test from 'node:test';
import assert from 'node:assert/strict';
import { avatarError, passwordError, accountError, noteErrors } from '../src/services/validation.js';
import { createSessionRefresh, confirmSession } from '../src/services/session.js';

test('valid note', () => assert.deepEqual(noteErrors({title:'Diary', description:'Today'}), {}));
test('short title and blank description', () => assert.deepEqual(Object.keys(noteErrors({title:' a ', description:' '})), ['title','description']));
test('note length limits', () => assert.deepEqual(Object.keys(noteErrors({title:'x'.repeat(51), description:'x'.repeat(50001)})), ['title','description']));
test('note boundaries', () => assert.deepEqual(noteErrors({title:'x'.repeat(50), description:'x'.repeat(50000)}), {}));
test('valid account', () => assert.equal(accountError({username:'diary', fullname:'Diary User'}), ''));
test('invalid username', () => assert.match(accountError({username:'a', fullname:'Diary User'}), /Username/));
test('invalid full name', () => assert.match(accountError({username:'diary', fullname:'a'}), /Full name/));
test('password is not trimmed and length is in bytes', () => { assert.equal(passwordError('  abcdef  '), ''); assert.match(passwordError('🙂'.repeat(19)), /72/); });
test('blank or short passwords', () => { assert.notEqual(passwordError('      '), ''); assert.notEqual(passwordError('abc'), ''); });
test('avatar validator handles absent optional file', () => assert.equal(avatarError(null), ''));
test('accepted file types', () => { for (const type of ['image/jpeg','image/png','image/gif','image/webp']) assert.equal(avatarError({type,size:1024}), ''); });
test('reject unsupported file types', () => assert.match(avatarError({type:'image/svg+xml',size:100}), /JPEG/));
test('reject empty and oversized files', () => { assert.notEqual(avatarError({type:'image/png',size:0}), ''); assert.notEqual(avatarError({type:'image/png',size:10485761}), ''); assert.equal(avatarError({type:'image/png',size:10485760}), ''); });
test('coalesce concurrent refreshes and late old-version requests', async () => {
  let calls=0; let resolve;
  const session=createSessionRefresh(() => { calls++; return new Promise(r => {resolve=r;}); });
  const first=session.renew(0), second=session.renew(0); await Promise.resolve(); assert.equal(calls,1); resolve(); await Promise.all([first,second]); assert.equal(session.version,1);
  await session.renew(0); assert.equal(calls,1);
});
test('refresh failure can recover without incrementing version', async () => {
  let calls=0; const session=createSessionRefresh(async () => { if (++calls===1) throw new Error('offline'); });
  await assert.rejects(session.renew(0), /offline/); assert.equal(session.version,0); await session.renew(0); assert.equal(session.version,1);
});
test('logout can wait for active refresh', async () => {
  let resolve; const session=createSessionRefresh(() => new Promise(r => {resolve=r;}));
  const refresh=session.renew(0); let done=false; const wait=session.settle().then(() => {done=true;}); await Promise.resolve(); assert.equal(done,false); resolve(); await Promise.all([refresh,wait]); assert.equal(done,true);
});

test('login confirms the browser session against the protected profile', async () => {
  const user={_id:'abc',username:'diary'};
  const client={post:async(path,body)=>{assert.equal(path,'/api/v1/users/login');assert.equal(body.username,'diary');return {data:{data:{user}}};},get:async path=>{assert.equal(path,'/api/v1/users/profile');return {data:{data:user}};}};
  assert.deepEqual(await confirmSession(client,{username:'diary'}),user);
});
test('successful login without cookies does not report an authenticated session', async () => {
  const client={post:async()=>({data:{data:{user:{_id:'abc'}}}}),get:async()=>{throw Object.assign(new Error('Unauthorized'),{response:{status:401}});}};
  await assert.rejects(confirmSession(client,{}),/browser session was not established/);
});
test('a stale profile belonging to a different user is rejected', async () => {
  const client={post:async()=>({data:{data:{user:{_id:'abc'}}}}),get:async()=>({data:{data:{_id:'other'}}})};
  await assert.rejects(confirmSession(client,{}),/Session could not be confirmed/);
});
