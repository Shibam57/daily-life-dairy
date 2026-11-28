const ApiError = require('../utils/ApiError');
// Process-local limiter; use a shared gateway/store for multi-instance deployments.
module.exports = function rateLimit(max, windowMs = 15*60*1000) {
  const entries = new Map();
  let nextSweep = 0;
  return (req,res,next) => {
    const now = Date.now();
    if (now >= nextSweep) {
      for (const [key,entry] of entries) if (entry.until <= now) entries.delete(key);
      nextSweep = now + 60000;
    }
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    let entry = entries.get(key);
    if (!entry || entry.until <= now) {
      if (entries.size >= 50000 && !entries.has(key)) return next(new ApiError(503,'Too many requests; please retry later'));
      entry = {count:0,until:now+windowMs}; entries.set(key,entry);
    }
    entry.count++;
    if (entry.count > max) { res.set('Retry-After',String(Math.ceil((entry.until-now)/1000))); return next(new ApiError(429,'Too many requests; please try again later')); }
    next();
  };
};
