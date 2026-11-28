const nodemailer = require('nodemailer');
const ApiError = require('./ApiError');
module.exports = async ({to,subject,html,text}) => {
  const {SMTP_USER:user,SMTP_PASS:pass,SMTP_HOST:host,SMTP_PORT:port,SMTP_SECURE:secure,SMTP_FROM:from} = process.env;
  if (!user || !pass) throw new ApiError(503,'Email service is not configured');
  try {
    const transporter = nodemailer.createTransport({...(host ? {host,port:Number(port || 587),secure:secure==='true'} : {service:'gmail'}),auth:{user,pass},connectionTimeout:15000,greetingTimeout:15000,socketTimeout:30000});
    await transporter.sendMail({from:from || `LifeDiary <${user}>`,to,subject,html,text});
  } catch { throw new ApiError(502,'Unable to send verification email; please retry registration'); }
};
