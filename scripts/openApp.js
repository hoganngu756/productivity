// Serves the built app and opens it in Chrome, to install it or to bring the installed one up to date.
import { spawn } from 'node:child_process';
import { preview } from 'vite';

let server;
try {
  server = await preview();
} catch (error) {
  console.error(`\nThe app couldn't be served: ${error.message}\nIf "npm run app" is still running in another terminal, stop it there first.\n`);
  process.exit(1);
}
const url = server.resolvedUrls.local[0];
if (process.platform === 'darwin') {
  spawn('open', ['-a', 'Google Chrome', url], { stdio: 'ignore' }).on('error', () => {});
}
console.log(`
Productivity is at ${url}

First time:  in Chrome, click the install icon at the right of the address bar.
Updating:    click "Update now" in the app when it appears.

Then press Ctrl+C here. The installed app doesn't need this.
`);
