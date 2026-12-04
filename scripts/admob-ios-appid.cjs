// The LevelPlay manifest script writes one AdMob app ID to both platforms.
// Android and iOS have different AdMob app IDs, so after each sync this sets
// the iOS one (package.json levelplay.admob.iosAppId) in Info.plist.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const cfg = (require(path.join(root, 'package.json')).levelplay || {}).admob || {};
const plist = path.join(root, 'ios', 'App', 'App', 'Info.plist');
if (!cfg.iosAppId || !fs.existsSync(plist)) process.exit(0);
let s = fs.readFileSync(plist, 'utf8');
const re = /(<key>GADApplicationIdentifier<\/key>\s*<string>)[^<]*(<\/string>)/;
if (re.test(s)) {
  s = s.replace(re, `$1${cfg.iosAppId}$2`);
} else {
  s = s.replace(/<\/dict>\s*<\/plist>\s*$/, `\t<key>GADApplicationIdentifier</key>\n\t<string>${cfg.iosAppId}</string>\n</dict>\n</plist>\n`);
}
fs.writeFileSync(plist, s);
console.log('[admob-ios-appid] GADApplicationIdentifier = ' + cfg.iosAppId);
