const fs = require('node:fs')
const { chromium } = require('playwright-core')

const candidates = [
  process.env.CHROMIUM_PATH,
  process.platform === 'win32' && 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  process.platform === 'win32' && 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  process.platform === 'darwin' && '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/usr/bin/google-chrome',
].filter(Boolean)

const executablePath = candidates.find(candidate => fs.existsSync(candidate))
const baseURL = process.env.BASE_URL || 'http://localhost:3000'

function launchBrowser() {
  return chromium.launch({ ...(executablePath ? { executablePath } : {}), args: ['--no-sandbox'] })
}

module.exports = { launchBrowser, baseURL }
