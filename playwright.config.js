import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir:'./tests', testMatch:'**/*.spec.js', timeout:30000, workers:1,
  use:{baseURL:'http://127.0.0.1:4173',viewport:{width:1470,height:923},deviceScaleFactor:1,headless:true,channel:'chrome'},
  reporter:[['list']],
  webServer:{command:'node server.mjs',url:'http://127.0.0.1:4173',reuseExistingServer:true},
});
