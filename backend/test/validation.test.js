const test = require('node:test');
const assert = require('node:assert/strict');
const v = require('../src/utils/validation');
const validateImage = require('../src/utils/imageValidation');
const rateLimit = require('../src/middlewares/rateLimit');
const errorHandler = require('../src/middlewares/errorHandler');
const asyncHandler = require('../src/utils/asyncHandler');
test('required fields reject missing values, objects and whitespace',()=>{
  for (const value of [undefined,null,{},[],42,'   ']) assert.throws(()=>v.text(value,'Field'),{statusCode:400});
  assert.equal(v.text('  hello  ','Field'),'hello');
  assert.equal(v.email(' EXAMPLE@Email.COM '),'example@email.com');
  assert.throws(()=>v.email('invalid'),{statusCode:400});
});
test('passwords preserve spaces and reject bcrypt truncation',()=>{
  assert.equal(v.password(' abcdef '),' abcdef ');
  assert.throws(()=>v.password('short'),{statusCode:400});
  assert.throws(()=>v.password('😀'.repeat(19)),{statusCode:400});
});
test('pagination rejects malformed, huge, negative and fractional values',()=>{
  for (const value of ['2x','-1','1.5','1e3','0','1001',{},['1']]) assert.throws(()=>v.integer(value,'page',1,1000),{statusCode:400});
  assert.equal(v.integer('10','page',1,1000),10);
});
test('strict booleans and MongoDB identifiers',()=>{
  assert.equal(v.boolean(false),false);
  for (const value of ['false',0,undefined,null]) assert.throws(()=>v.boolean(value),{statusCode:400});
  assert.throws(()=>v.objectId('123'),{statusCode:400});
  assert.equal(v.objectId('abcdefabcdefabcdefabcdef'),'abcdefabcdefabcdefabcdef');
});
test('search metacharacters are treated literally',()=>{
  const input = 'a.*(b)[c]$^?+|\\';
  const regex = new RegExp(v.escapeRegex(input));
  assert.ok(regex.test(input)); assert.ok(!regex.test('abc'));
});
test('avatar type is checked against content, not just supplied MIME',()=>{
  const buffer = Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0]);
  assert.equal(validateImage({buffer,mimetype:'image/png'}),'image/png');
  assert.throws(()=>validateImage({buffer,mimetype:'image/jpeg'}),{statusCode:400});
  assert.throws(()=>validateImage({buffer:Buffer.from('<svg>bad</svg>'),mimetype:'image/png'}),{statusCode:400});
});
test('rate limiter enforces limit and separates IPs',()=>{
  const limiter=rateLimit(2); const res={set(){}}; let err;
  const hit=ip=>{err=undefined;limiter({ip},res,e=>err=e);return err;};
  assert.equal(hit('a'),undefined);assert.equal(hit('a'),undefined);assert.equal(hit('a').statusCode,429);assert.equal(hit('b'),undefined);
});
test('error handler maps duplicate keys and hides sensitive database errors',()=>{
  const res={status(n){this.code=n;return this;},json(b){this.body=b;return this;}};
  errorHandler({code:11000,message:'private@example.com'}, {},res,()=>{});assert.equal(res.code,409);assert.ok(!JSON.stringify(res.body).includes('private@example.com'));
  const original=console.error; console.error=()=>{}; try {errorHandler(new Error('secret connection string'),{},res,()=>{});} finally {console.error=original;}
  assert.equal(res.code,500);assert.equal(res.body.message,'Internal Server Error');
});
test('async wrapper catches synchronous and asynchronous errors',async()=>{
  for (const fn of [()=>{throw Error('x');},async()=>{throw Error('x');}]) {let error;await asyncHandler(fn)({}, {}, e=>error=e);assert.equal(error.message,'x');}
});
