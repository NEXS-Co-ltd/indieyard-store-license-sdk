import crypto from 'node:crypto'

/**
 * Indieyard Store License & Entitlements API Client (Zero-dependency, Node.js 20+)
 * Supports:
 *  - Level 1: Online License Key Activation / Refresh / Deactivation
 *  - Level 2: Offline Ed25519 Signed JWT Verification (zero network calls after first activation)
 *  - Level 3: OAuth 2.0 Device Authorization Flow + Entitlements API
 */
export class IndieyardStoreClient {
  /**
   * @param {{ baseUrl?: string, productId: string, publicKeyPem?: string }} options
   */
  constructor(options) {
    this.baseUrl = (options.baseUrl || 'https://store.indieyard.games').replace(/\/$/, '')
    this.productId = options.productId
    this.publicKeyPem = options.publicKeyPem || ''
  }

  static computeDeviceHash(productId, deviceId) {
    return crypto.createHash('sha256').update(`${productId}:${deviceId}`).digest('hex')
  }

  async _postJson(path, body, headers = {}) {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...headers,
      },
      body: JSON.stringify(body),
    })
    const data = await res.json().catch(() => ({}))
    return { ok: res.ok, status: res.status, data }
  }

  // ---------- Level 1 / Level 2 ----------

  /**
   * Activate a license key on this device. Returns an Ed25519-signed offline JWT on success.
   */
  async activateLicense({ licenseKey, deviceId, deviceName = 'Player PC' }) {
    return this._postJson('/api/v1/licenses/activate', {
      product_id: this.productId,
      license_key: licenseKey,
      device_id: deviceId,
      device_name: deviceName,
    })
  }

  /**
   * Refresh the offline JWT for an already-activated device (checks revocation status on server).
   */
  async refreshLicense({ licenseKey, deviceId }) {
    return this._postJson('/api/v1/licenses/refresh', {
      product_id: this.productId,
      license_key: licenseKey,
      device_id: deviceId,
    })
  }

  /**
   * Release this device's activation slot so the player can move to another PC/phone.
   */
  async deactivateLicense({ licenseKey, deviceId }) {
    return this._postJson('/api/v1/licenses/deactivate', {
      product_id: this.productId,
      license_key: licenseKey,
      device_id: deviceId,
    })
  }

  /**
   * Level 2: Verify an Ed25519-signed offline JWT completely offline using the product's SPKI PEM public key.
   * @param {{ token: string, deviceId?: string, publicKeyPem?: string, nowSec?: number }} params
   */
  verifyOfflineToken({ token, deviceId, publicKeyPem, nowSec = Math.floor(Date.now() / 1000) }) {
    const pem = (publicKeyPem || this.publicKeyPem || '').trim()
    if (!pem) {
      return { valid: false, reason: 'PUBLIC_KEY_MISSING' }
    }
    const parts = String(token || '').split('.')
    if (parts.length !== 3) {
      return { valid: false, reason: 'MALFORMED_JWT' }
    }

    const [headerB64, payloadB64, sigB64] = parts
    let header
    let payload
    try {
      header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'))
      payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'))
    } catch {
      return { valid: false, reason: 'INVALID_JWT_JSON' }
    }

    if (header.alg !== 'EdDSA') {
      return { valid: false, reason: `UNEXPECTED_ALG:${header.alg}` }
    }

    const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8')
    const signature = Buffer.from(sigB64, 'base64url')

    let sigOk = false
    try {
      sigOk = crypto.verify(null, signingInput, pem, signature)
    } catch (err) {
      return { valid: false, reason: `PUBLIC_KEY_ERROR:${err instanceof Error ? err.message : 'unknown'}` }
    }

    if (!sigOk) {
      return { valid: false, reason: 'INVALID_SIGNATURE', payload }
    }

    if (payload.iss !== 'https://store.indieyard.games') {
      return { valid: false, reason: 'ISSUER_MISMATCH', payload }
    }

    if (this.productId && payload.gid !== this.productId) {
      return { valid: false, reason: 'PRODUCT_ID_MISMATCH', payload }
    }

    if (deviceId) {
      const expectedHash = IndieyardStoreClient.computeDeviceHash(payload.gid, deviceId)
      if (payload.dev !== expectedHash) {
        return { valid: false, reason: 'DEVICE_HASH_MISMATCH', payload }
      }
    }

    if (typeof payload.exp !== 'number' || payload.exp < nowSec) {
      return { valid: false, reason: 'TOKEN_EXPIRED', payload }
    }

    return {
      valid: true,
      reason: 'OK',
      payload,
      entitlements: Array.isArray(payload.ent) ? payload.ent : [],
      expiresAt: new Date(payload.exp * 1000).toISOString(),
    }
  }

  // ---------- Level 3 (OAuth Device Flow + Entitlements) ----------

  /**
   * Step 1: Request a short 8-char user_code & verification_uri for browser login.
   */
  async startDeviceAuth({ deviceId, deviceName = 'Game Client' } = {}) {
    return this._postJson('/api/v1/oauth/device', {
      product_id: this.productId,
      ...(deviceId ? { device_id: deviceId } : {}),
      device_name: deviceName,
    })
  }

  /**
   * Step 2: Poll for access_token after the user approves the code in their browser.
   */
  async pollDeviceToken({ deviceCode }) {
    return this._postJson('/api/v1/oauth/token', {
      device_code: deviceCode,
    })
  }

  /**
   * Step 3: Check live purchase ownership & DLC entitlements using the Bearer access_token.
   */
  async getEntitlements({ accessToken }) {
    const url = `${this.baseUrl}/api/v1/entitlements?product_id=${encodeURIComponent(this.productId)}`
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    })
    const data = await res.json().catch(() => ({}))
    return { ok: res.ok, status: res.status, data }
  }
}
