// Fixes for capacitor-levelplay-ads 0.1.42, applied after every npm install ("postinstall").
// Safe to run twice. Fails the install if the plugin changed and an anchor is gone.
//  1. Android banner destroyed itself on its first auto-refresh (same view is "old" and "new").
//  2. A consent "Decline" was stored with gdprApplies=0, which reads back as GRANTED.
const fs = require('fs');
const path = require('path');

const base = path.join(__dirname, '..', 'node_modules', 'capacitor-levelplay-ads');
const J = 'android/src/main/java/com/capacitor/plugins/levelplay/';
const MARK = 'PATCHED(ads-fix)';

function patch(file, edits) {
  const p = path.join(base, file);
  let s = fs.readFileSync(p, 'utf8');
  if (s.includes(MARK)) return;
  for (const [re, to] of edits) {
    if (!re.test(s)) throw new Error('patch-levelplay: anchor not found in ' + file + ' ' + re);
    s = s.replace(re, to);
  }
  fs.writeFileSync(p, s);
  console.log('patch-levelplay: patched ' + file);
}

patch(J + 'banner/BannerExecutor.java', [
  [/(public void onAdLoaded\(@NonNull LevelPlayAdInfo adInfo\) \{\s*activity\.runOnUiThread\(\(\) -> \{\s*isLoading = false;)/,
    '$1\n                        // ' + MARK + ': auto-refresh of the live banner, keep it as it is\n' +
    '                        if (bannerView == pendingView) {\n' +
    '                            bridge.fireEvent("onBannerAdLoaded", AdJsonUtil.adInfoToJS(adInfo));\n' +
    '                            return;\n' +
    '                        }'],
  [/(public void onAdLoadFailed\(@NonNull LevelPlayAdError error\) \{\s*activity\.runOnUiThread\(\(\) -> \{\s*isLoading = false;)/,
    '$1\n                        // ' + MARK + ': a failed refresh must not destroy the live banner\n' +
    '                        if (bannerView == pendingView) {\n' +
    '                            bridge.fireEvent("onBannerAdLoadFailed", AdJsonUtil.adErrorToJS(error));\n' +
    '                            return;\n' +
    '                        }'],
]);

patch(J + 'consent/TcfPrefs.java', [
  [/e\.putInt\(KEY_GDPR_APPLIES, 0\);/, 'e.putInt(KEY_GDPR_APPLIES, granted ? 0 : 1); // ' + MARK],
]);

patch('ios/Sources/LevelPlayAdsPlugin/TcfPrefs.swift', [
  [/d\.set\(0, forKey: gdprApplies\)/, 'd.set(granted ? 0 : 1, forKey: gdprApplies) // ' + MARK],
]);
