// Adds the Meta (Facebook) SDK to the generated Android project so installs from
// our Facebook/Instagram app-install adverts can be counted. Safe to run twice.
// usage: node scripts/add-fbsdk-android.cjs <appId> <clientToken>
const fs = require('fs');
const path = require('path');

const [appId, token] = process.argv.slice(2);
if (!appId || !token) throw new Error('usage: add-fbsdk-android.cjs <appId> <clientToken>');
const app = path.join(__dirname, '..', 'android', 'app');
const edit = (file, marker, anchor, replacement) => {
  const p = path.join(app, file);
  const s = fs.readFileSync(p, 'utf8');
  if (s.includes(marker)) return;
  if (!anchor.test(s)) throw new Error(file + ' anchor missing');
  fs.writeFileSync(p, s.replace(anchor, replacement));
};

edit('build.gradle', 'com.facebook.android:facebook-core', /\ndependencies \{\r?\n/,
  m => `${m}    implementation 'com.facebook.android:facebook-core:18.1.3'\n`);

edit('src/main/res/values/strings.xml', 'facebook_app_id', /<\/resources>/,
  `    <string name="facebook_app_id">${appId}</string>\n` +
  `    <string name="facebook_client_token">${token}</string>\n</resources>`);

edit('src/main/AndroidManifest.xml', 'com.facebook.sdk.ApplicationId', /[ \t]*<\/application>/,
  [['ApplicationId', '@string/facebook_app_id'], ['ClientToken', '@string/facebook_client_token'],
   ['AutoLogAppEventsEnabled', 'true'], ['AdvertiserIDCollectionEnabled', 'true']]
    .map(([n, v]) => `        <meta-data android:name="com.facebook.sdk.${n}" android:value="${v}"/>\n`).join('') +
  '    </application>');

console.log('Facebook SDK added to Android, app', appId);
