const test=require('node:test');
const assert=require('node:assert/strict');
const sendEmail=require('../src/utils/sendEmail');
const email={to:'user@example.test',subject:'Verify',html:'<p>Verify</p>',text:'Verify'};
test('Brevo uses HTTPS, trims key and sends verified sender',async t=>{
  process.env.BREVO_API_KEY=' test-key ';
  process.env.BREVO_SENDER_EMAIL=' sender@example.test ';
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    assert.equal(url,'https://api.brevo.com/v3/smtp/email');
    assert.equal(options.headers['api-key'],'test-key');
    assert.equal(JSON.parse(options.body).sender.email,'sender@example.test');
    return {ok:true};
  });
  await sendEmail(email);
});
test('Brevo 401 produces safe 502 without logging provider body or credentials',async t=>{
  process.env.BREVO_API_KEY='test-key';process.env.BREVO_SENDER_EMAIL='sender@example.test';
  t.mock.method(globalThis,'fetch',async()=>({ok:false,status:401,json:async()=>({message:'invalid key test-key'})}));
  const log=t.mock.method(console,'error',()=>{});
  await assert.rejects(sendEmail(email),{statusCode:502});
  assert.match(JSON.stringify(log.mock.calls[0].arguments),/Check complete active API key/);
  assert.doesNotMatch(JSON.stringify(log.mock.calls[0].arguments),/test-key/);
});
test('missing Brevo credentials produce 503 before request',async()=>{
  delete process.env.BREVO_API_KEY;
  await assert.rejects(sendEmail(email),{statusCode:503});
});
