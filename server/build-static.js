import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isPreview, previewFirebaseConfig } from './preview-firebase.js';

mkdirSync('public', { recursive: true });
for (const path of [
  'index.html', 'app.js', 'auth.js', 'db.js', 'shared.css', 'posts.json',
  'logo.png', 'logo-icon.png', 'logo(1).png', 'logo(2).png', 'contacts', 'holovna', 'img', 'media', 'pages',
]) cpSync(path, 'public/' + path, { recursive: true });

if (isPreview()) {
  const config = previewFirebaseConfig(process.env.FIREBASE_PREVIEW_WEB_CONFIG);
  const html = readFileSync('index.html', 'utf8');
  if (!html.includes('<!-- preview-firebase -->')) throw new Error('Missing Firebase preview marker');
  const json = JSON.stringify(config).replaceAll('<', '\\u003c');
  writeFileSync('public/index.html', html.replace('<!-- preview-firebase -->',
    () => '<script type="application/json" id="preview-firebase">' + json + '</script>'));
}
