const {duration} = require('./session');
function validateConfig(env = process.env) {
  if (!/^mongodb(?:\+srv)?:\/\//.test(env.MONGODB_URL || '')) throw new Error('Set a valid MONGODB_URL');
  for (const name of ['ACCESS_TOKEN_SECRET','REFRESH_TOKEN_SECRET']) {
    if (!env[name] || env[name].length < 32 || env[name].startsWith('replace-with-')) throw new Error(`Set ${name} to a random secret of at least 32 characters`);
  }
  if (env.ACCESS_TOKEN_SECRET === env.REFRESH_TOKEN_SECRET) throw new Error('Access and refresh token secrets must differ');
  if (!env.CLIENT_URL) throw new Error('Set CLIENT_URL');
  for (const value of [env.CLIENT_URL,...(env.CORS_ORIGIN || '').split(',').map(x=>x.trim()).filter(Boolean)]) {
    let url; try { url = new URL(value); } catch { throw new Error('Invalid client/CORS URL'); }
    if (!['http:','https:'].includes(url.protocol) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw new Error('Client/CORS URLs must be HTTP(S) origins');
  }
  duration(env.ACCESS_TOKEN_EXPIRY || '15m'); duration(env.REFRESH_TOKEN_EXPIRY || '7d');
  if (!['lax','strict','none'].includes((env.COOKIE_SAME_SITE || 'lax').toLowerCase())) throw new Error('Invalid COOKIE_SAME_SITE');
  if (env.TRUST_PROXY !== undefined && !/^\d+$/.test(env.TRUST_PROXY)) throw new Error('TRUST_PROXY must be a trusted hop count');
  const port = Number(env.PORT || 8000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid PORT');
  return {port};
}
module.exports = validateConfig;
