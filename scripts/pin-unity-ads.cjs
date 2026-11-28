// Forces Unity Ads 4.21.0 + the LevelPlay adapter built against it in android/app/build.gradle.
// Unity requires 4.21.0 once the ironSource network stops serving (31 Dec 2026). The
// capacitor-levelplay-ads sync hook regenerates its adapter block with older versions on every
// `cap sync`, so the versions are forced with a resolutionStrategy that survives the sync.
// Usage (after `npx cap sync android`):  node scripts/pin-unity-ads.cjs
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', 'android', 'app', 'build.gradle');
let s = fs.readFileSync(file, 'utf8');
if (s.includes("force 'com.unity3d.ads:unity-ads:4.21.0'")) {
  console.log('unity-ads pin already present');
} else {
  const anchor = "apply from: 'capacitor.build.gradle'";
  if (!s.includes(anchor)) { console.error('anchor not found in app/build.gradle'); process.exit(1); }
  const pin = [
    'configurations.all {',
    '    resolutionStrategy {',
    "        force 'com.unity3d.ads:unity-ads:4.21.0'",
    "        force 'com.unity3d.ads-mediation:unityads-adapter:5.16.0'",
    '    }',
    '}',
    '',
    anchor
  ].join('\n');
  s = s.replace(anchor, pin);
  fs.writeFileSync(file, s);
  console.log('unity-ads 4.21.0 pin added');
}
