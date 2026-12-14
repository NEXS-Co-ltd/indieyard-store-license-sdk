#!/usr/bin/env node
import os from 'node:os'
import { IndieyardStoreClient } from '../src/indieyard-client.mjs'

function parseArgs(argv) {
  const args = {}
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a.startsWith('--')) {
      const key = a.slice(2)
      const next = argv[i + 1]
      if (!next || next.startsWith('--')) {
        args[key] = true
      } else {
        args[key] = next
        i++
      }
    }
  }
  return args
}

const args = parseArgs(process.argv.slice(2))
const baseUrl = String(args['base-url'] || process.env.INDIEYARD_STORE_URL || 'https://store.indieyard.games')
const productId = String(args['product-id'] || process.env.INDIEYARD_PRODUCT_ID || '')
const licenseKey = String(args['license-key'] || process.env.INDIEYARD_LICENSE_KEY || '')
const deviceId = String(args['device-id'] || `cli-${os.hostname()}`)
const publicKeyPem = String(args['public-key'] || process.env.INDIEYARD_PUBLIC_KEY_PEM || '')
const mode = String(args.mode || 'license') // license | oauth

if (!productId) {
  console.log(`
Indieyard Store License API CLI Tester

Usage (Level 1 / Level 2):
  node tester/cli.mjs \\
    --base-url https://stg-store.indieyard.games \\
    --product-id <PRODUCT_ID> \\
    --license-key IY-XXXX-XXXX-XXXX-XXXX \\
    [--device-id my-test-pc] \\
    [--public-key "-----BEGIN PUBLIC KEY-----..."]

Usage (Level 3 OAuth Device Flow):
  node tester/cli.mjs \\
    --mode oauth \\
    --base-url https://stg-store.indieyard.games \\
    --product-id <PRODUCT_ID>
`)
  process.exit(1)
}

const client = new IndieyardStoreClient({ baseUrl, productId, publicKeyPem })

if (mode === 'oauth') {
  console.log(`[Level 3] Requesting device code from ${baseUrl}...`)
  const start = await client.startDeviceAuth({ deviceId, deviceName: `CLI (${os.hostname()})` })
  console.log(`HTTP ${start.status}:`, JSON.stringify(start.data, null, 2))
  if (!start.ok) process.exit(1)

  console.log('\n========================================')
  console.log(`Open in browser: ${start.data.verification_uri_complete}`)
  console.log(`User Code      : ${start.data.user_code}`)
  console.log('========================================\n')

  const intervalMs = Math.max(3, Number(start.data.interval || 5)) * 1000
  const deadline = Date.now() + Number(start.data.expires_in || 600) * 1000

  while (Date.now() < deadline) {
    await new Promise(r => setTimeout(r, intervalMs))
    const poll = await client.pollDeviceToken({ deviceCode: start.data.device_code })
    if (poll.status === 428) {
      process.stdout.write('.')
      continue
    }
    console.log(`\nToken response (HTTP ${poll.status}):`, JSON.stringify(poll.data, null, 2))
    if (!poll.ok) process.exit(1)

    const ent = await client.getEntitlements({ accessToken: poll.data.access_token })
    console.log(`Entitlements (HTTP ${ent.status}):`, JSON.stringify(ent.data, null, 2))
    if (ent.data?.token && publicKeyPem) {
      const offline = client.verifyOfflineToken({ token: ent.data.token, deviceId })
      console.log('Offline Ed25519 verify:', JSON.stringify(offline, null, 2))
    }
    process.exit(0)
  }
  console.error('\nDevice authorization timed out.')
  process.exit(1)
}

if (!licenseKey) {
  console.error('Error: --license-key is required in license mode.')
  process.exit(1)
}

console.log(`[1/3] POST /api/v1/licenses/activate -> ${baseUrl}`)
const act = await client.activateLicense({ licenseKey, deviceId, deviceName: `CLI (${os.hostname()})` })
console.log(`HTTP ${act.status}:`, JSON.stringify(act.data, null, 2))

if (!act.ok) {
  process.exit(0)
}

if (publicKeyPem && act.data.token) {
  console.log('\n[2/3] Offline Ed25519 JWT Verification (Level 2)')
  const verify = client.verifyOfflineToken({ token: act.data.token, deviceId })
  console.log('Result:', JSON.stringify(verify, null, 2))

  // Tamper test
  const tampered = act.data.token.slice(0, -4) + (act.data.token.endsWith('AAAA') ? 'BBBB' : 'AAAA')
  const tamperCheck = client.verifyOfflineToken({ token: tampered, deviceId })
  console.log('Tampered token check (expected valid=false):', JSON.stringify(tamperCheck))
} else {
  console.log('\n[2/3] Skipping offline Ed25519 verify (--public-key not supplied)')
}

console.log('\n[3/3] POST /api/v1/licenses/refresh')
const ref = await client.refreshLicense({ licenseKey, deviceId })
console.log(`HTTP ${ref.status}:`, JSON.stringify(ref.data, null, 2))

if (args.deactivate) {
  console.log('\n[Cleanup] POST /api/v1/licenses/deactivate')
  const deact = await client.deactivateLicense({ licenseKey, deviceId })
  console.log(`HTTP ${deact.status}:`, JSON.stringify(deact.data, null, 2))
}
