import { defineConfig,devices } from '@playwright/test'

const port = 3371
const external = process.env.PLAYWRIGHT_BASE_URL
const baseURL = external || 'http://127.0.0.1:'+port
export default defineConfig({
  testDir:'./tests/e2e',
  fullyParallel:true,
  use:{
    ...devices['Desktop Chrome'],
    baseURL,
    launchOptions: process.env.CHROMIUM_EXECUTABLE_PATH ? { executablePath: process.env.CHROMIUM_EXECUTABLE_PATH } : undefined,
  },
  webServer:external ? undefined : {
    command:'npm run dev -- --hostname 127.0.0.1 --port '+port,
    url:baseURL,
    reuseExistingServer:false,
    timeout:60_000,
    env:{
      NEXT_PUBLIC_SUPABASE_URL:'',
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:'',
      NEXT_PUBLIC_APP_URL:baseURL,
    },
  },
})
