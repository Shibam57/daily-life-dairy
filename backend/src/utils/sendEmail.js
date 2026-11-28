const ApiError = require('./ApiError');

function rejectionHint(status, result) {
  const message = typeof result?.message === 'string' ? result.message : '';
  if (/\bip\b|ip address/i.test(message)) return 'Check Brevo authorized outbound IPs';
  if (/sender|domain/i.test(message)) return 'Check verified sender and domain';
  if (/permission|scope/i.test(message) || status === 403) return 'Check transactional email permissions and account activation';
  if (status === 401) return 'Check complete active API key and IP restrictions';
  if (status === 429) return 'Email provider rate limit';
  return 'Email provider rejected request';
}

module.exports = async function sendEmail({to,subject,html,text}) {
  const apiKey = process.env.BREVO_API_KEY?.trim();
  const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim();
  if (!apiKey || !senderEmail) throw new ApiError(503,'Email service is not configured');
  let response;
  try {
    response = await fetch('https://api.brevo.com/v3/smtp/email',{
      method:'POST',
      headers:{accept:'application/json','api-key':apiKey,'content-type':'application/json'},
      body:JSON.stringify({sender:{name:'LifeDiary',email:senderEmail},to:[{email:to}],subject,htmlContent:html,textContent:text}),
      signal:AbortSignal.timeout(15000)
    });
  } catch (error) {
    // Never log API keys, verification links, provider bodies or recipient addresses.
    console.error('Brevo connection failed:', {name:error.name,code:error.cause?.code || error.code});
    throw new ApiError(502,'Unable to send verification email; please retry registration');
  }
  if (!response.ok) {
    const result = await response.json().catch(()=>({}));
    console.error('Brevo API error:', {status:response.status,hint:rejectionHint(response.status,result)});
    throw new ApiError(502,'Unable to send verification email; please retry registration');
  }
  console.log('Verification email accepted by Brevo');
};
