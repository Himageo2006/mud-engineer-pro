// Adds every ID in skadnetwork-ids.txt to an iOS Info.plist. Safe to run twice.
// usage: node scripts/add-skadnetworks.cjs [ios/App/App/Info.plist]
const fs = require('fs');
const path = require('path');
const plist = process.argv[2] || 'ios/App/App/Info.plist';
const ids = fs.readFileSync(path.join(__dirname, 'skadnetwork-ids.txt'), 'utf8').split(/\s+/).filter(Boolean);
let s = fs.readFileSync(plist, 'utf8');
const have = new Set((s.match(/[a-z0-9]+\.skadnetwork/gi) || []).map((x) => x.toLowerCase()));
const add = ids.filter((i) => !have.has(i));
const items = add.map((i) => `\t\t<dict>\n\t\t\t<key>SKAdNetworkIdentifier</key>\n\t\t\t<string>${i}</string>\n\t\t</dict>\n`).join('');
if (add.length) {
  if (/<key>SKAdNetworkItems<\/key>\s*<array>/.test(s)) s = s.replace(/<key>SKAdNetworkItems<\/key>\s*<array>[ \t]*\r?\n?/, (m) => m + items);
  else s = s.replace(/<\/dict>\s*<\/plist>\s*$/, `\t<key>SKAdNetworkItems</key>\n\t<array>\n${items}\t</array>\n</dict>\n</plist>\n`);
  fs.writeFileSync(plist, s);
}
console.log('SKAdNetwork IDs added: ' + add.length + ', total: ' + (have.size + add.length));
