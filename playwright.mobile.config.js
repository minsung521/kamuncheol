import { defineConfig } from '@playwright/test';
// Mobile page checks (public/mobile.html). Kept separate from the Mac config so `npm test` is unchanged.
// On the Mac this uses installed Google Chrome like the Mac suite; set PW_CHROMIUM_PATH to use another Chromium.
const browser = process.env.PW_CHROMIUM_PATH ? { launchOptions:{ executablePath:process.env.PW_CHROMIUM_PATH } } : { channel:'chrome' };
export default defineConfig({
  testDir:'./tests', testMatch:'**/*.mobile.js', timeout:60000, workers:1,
  use:{ baseURL:'http://127.0.0.1:4175', headless:true, ...browser },
  reporter:[['list']],
  webServer:{ command:'node server.mjs', env:{ PORT:'4175' }, url:'http://127.0.0.1:4175/mobile.html', reuseExistingServer:true },
});
