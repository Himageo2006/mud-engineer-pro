// Gives the generated Android project the app's navy launch colours (the Capacitor template
// starts on a light system splash and a white window, which flashes before the dark app loads).
// android/ is regenerated, so run this after `npx cap sync android`:  node scripts/android-theme.cjs
const fs = require('fs');
const path = require('path');
const file = path.join(__dirname, '..', 'android', 'app', 'src', 'main', 'res', 'values', 'styles.xml');
let s = fs.readFileSync(file, 'utf8');
const BG = '#0a1122';
if (s.includes('windowSplashScreenBackground')) {
  console.log('launch theme already patched');
} else {
  s = s.replace(
    /(<style name="AppTheme\.NoActionBarLaunch" parent="Theme\.SplashScreen">)/,
    `$1\n        <item name="windowSplashScreenBackground">${BG}</item>\n        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>`
  );
  s = s.replace(
    /(<style name="AppTheme\.NoActionBar" parent="Theme\.AppCompat\.DayNight\.NoActionBar">)/,
    `$1\n        <item name="android:windowBackground">${BG}</item>\n        <item name="android:colorBackground">${BG}</item>\n        <item name="android:statusBarColor">${BG}</item>\n        <item name="android:navigationBarColor">${BG}</item>`
  );
  fs.writeFileSync(file, s);
  console.log('launch theme patched');
}
