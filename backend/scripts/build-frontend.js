const path = require('node:path');
const {spawnSync} = require('node:child_process');
const frontend = path.resolve(__dirname,'../frontend');
// Force same-origin URLs for this combined deployment, even if a stale Vite
// environment variable exists on Render or in a local .env file.
const result = spawnSync(process.execPath,[path.join(frontend,'node_modules/vite/bin/vite.js'),'build'],{
  cwd:frontend, env:{...process.env,VITE_API_ORIGIN:''},stdio:'inherit'
});
if (result.error) console.error('Frontend build failed:',result.error.message);
process.exit(result.status ?? 1);
