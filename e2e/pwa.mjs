// Verifica instalabilidade via CDP (Page.getInstallabilityErrors) e manifest/SW.
import { BASE, launch } from './helpers.mjs'
const { browser, context } = await launch({ isMobile: false })
const page = await context.newPage()
await page.goto(BASE); await page.waitForTimeout(1500)
const cdp = await context.newCDPSession(page)
const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors')
const { url, errors } = await cdp.send('Page.getAppManifest')
const sw = await page.evaluate(async () => !!(await navigator.serviceWorker.getRegistration()))
console.log(JSON.stringify({ manifestUrl: url, manifestErrors: errors, installabilityErrors, serviceWorker: sw }, null, 1))
await browser.close()
process.exitCode = installabilityErrors.length || errors.length || !sw ? 1 : 0
