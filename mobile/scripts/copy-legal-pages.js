/**
 * After `expo export -p web`, copies the privacy policy and account-deletion
 * pages (kept in ../firebase/public) into firebase/site/ (the built web app), so Firebase Hosting serves
 * them next to the web app at /privacy and /delete-account.
 */
const fs = require('fs');
const path = require('path');

const from = path.join(__dirname, '..', '..', 'firebase', 'public');
const to = path.join(__dirname, '..', '..', 'firebase', 'site');

if (!fs.existsSync(to)) {
  console.error('firebase/site not found - run "npm run build:web".');
  process.exit(1);
}

for (const name of fs.readdirSync(from)) {
  if (!name.endsWith('.html')) continue;
  fs.copyFileSync(path.join(from, name), path.join(to, name));
  console.log(`Copied ${name}`);
}
