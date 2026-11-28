const path = require('node:path');
require('dotenv').config({path:path.resolve(__dirname,'../.env'),quiet:true});
const mongoose = require('mongoose');
const connectDB = require('./db/mongooDB');
const validateConfig = require('./utils/config');
async function start() {
  const {port} = validateConfig();
  if (process.env.SERVE_FRONTEND === 'true') {
    const fs = require('node:fs');
    const dist = path.resolve(__dirname,'..',process.env.FRONTEND_DIST || 'frontend/dist');
    if (!fs.existsSync(path.join(dist,'index.html'))) throw new Error('Set up the frontend build before starting (npm run build:frontend)');
  }
  const app = require('./app');
  await connectDB();
  const server = app.listen(port,'0.0.0.0',()=>console.log(`LifeDiary API listening on port ${port}`));
  server.on('error',async error=>{ console.error('HTTP server failed:',error.code || error.name); await mongoose.disconnect(); process.exit(1); });
  let stopping = false;
  async function stop() {
    if (stopping) return;
    stopping = true;
    const timer = setTimeout(()=>process.exit(1),10000); timer.unref();
    server.close(async()=>{try{await mongoose.disconnect();clearTimeout(timer);process.exit(0);}catch{process.exit(1);}});
  }
  process.on('SIGINT',stop); process.on('SIGTERM',stop);
}
start().catch(async error=>{
  // Avoid logging connection strings or provider credentials.
  console.error('Startup failed:',error.name === 'Error' && /^(Set |Invalid |Access and |Token expiry|TRUST_PROXY)/.test(error.message) ? error.message : error.name);
  await mongoose.disconnect().catch(()=>{}); process.exit(1);
});
