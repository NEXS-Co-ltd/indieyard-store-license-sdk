#!/usr/bin/env node
import http from 'node:http'
import os from 'node:os'
import { IndieyardStoreClient } from '../src/indieyard-client.mjs'

const PORT = Number(process.env.PORT || 4173)
const DEFAULT_DEVICE_ID = `dev-${os.hostname()}`.replace(/[^a-zA-Z0-9._-]/g, '_')

const HTML = `<!doctype html>
<html lang="ja">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Indieyard Store License API Tester</title>
  <style>
    :root { color-scheme: dark; --bg:#090b12; --card:#121524; --border:#242942; --accent:#8b5cf6; --ok:#10b981; --err:#f43f5e; --text:#f4f4f8; --muted:#9ca3af; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: system-ui, -apple-system, 'Segoe UI', sans-serif; background: var(--bg); color: var(--text); line-height: 1.5; }
    .wrap { max-width: 980px; margin: 0 auto; padding: 24px 16px 64px; }
    h1 { margin: 0 0 6px; font-size: 24px; }
    .sub { color: var(--muted); font-size: 13px; margin: 0 0 20px; }
    .card { background: var(--card); border: 1px solid var(--border); border-radius: 16px; padding: 18px; margin-bottom: 16px; }
    .card h2 { margin: 0 0 12px; font-size: 15px; display: flex; align-items: center; gap: 8px; }
    .grid { display: grid; gap: 12px; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); }
    label { display: block; font-size: 12px; font-weight: 600; color: #cbd5e1; margin-bottom: 4px; }
    input, select, textarea { width: 100%; background: #0a0c14; border: 1px solid var(--border); color: var(--text); border-radius: 10px; padding: 8px 10px; font-size: 13px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    textarea { min-height: 82px; resize: vertical; }
    .btns { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
    button { border: 0; border-radius: 10px; padding: 8px 14px; font-size: 13px; font-weight: 700; cursor: pointer; background: var(--accent); color: #fff; }
    button.sec { background: #1f2438; border: 1px solid var(--border); color: var(--text); }
    button.ok { background: var(--ok); color: #052e16; }
    button.err { background: var(--err); color: #fff; }
    button:disabled { opacity: .5; cursor: not-allowed; }
    pre { margin: 12px 0 0; padding: 12px; border-radius: 10px; background: #07080f; border: 1px solid var(--border); font-size: 12px; overflow: auto; max-height: 300px; white-space: pre-wrap; word-break: break-all; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 11px; font-weight: 700; background: #262147; color: #c4b5fd; }
    .codebox { margin-top: 10px; padding: 12px; border-radius: 10px; border: 1px solid #0ea5e955; background: #0ea5e915; font-size: 13px; }
    .codebox a { color: #38bdf8; font-weight: 700; }
    .bigcode { font-family: ui-monospace, monospace; font-size: 22px; font-weight: 900; letter-spacing: 2px; color: #fff; }
  </style>
</head>
<body>
  <div class="wrap">
    <h1>Indieyard Store License API Tester</h1>
    <p class="sub">Level 1（オンライン認証）・Level 2（Ed25519 オフライン署名検証）・Level 3（OAuth Device Flow）の接続動作をローカルで検証できる公式テストツールです。</p>

    <div class="card">
      <h2>共通接続設定</h2>
      <div class="grid">
        <div>
          <label>接続先ストア URL</label>
          <select id="baseUrlPreset" onchange="document.getElementById('baseUrl').value=this.value">
            <option value="https://stg-store.indieyard.games">ステージング (stg-store.indieyard.games)</option>
            <option value="https://store.indieyard.games">本番 (store.indieyard.games)</option>
            <option value="http://localhost:3001">ローカル (localhost:3001)</option>
          </select>
        </div>
        <div>
          <label>カスタム Base URL</label>
          <input id="baseUrl" value="https://stg-store.indieyard.games" />
        </div>
        <div>
          <label>Product ID（出品者画面でコピー）*</label>
          <input id="productId" placeholder="xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx" />
        </div>
        <div>
          <label>Device ID（端末識別子）</label>
          <input id="deviceId" value="${DEFAULT_DEVICE_ID}" />
        </div>
      </div>
    </div>

    <div class="card">
      <h2><span class="badge">Level 1</span> オンライン・ライセンスキー認証</h2>
      <div class="grid">
        <div>
          <label>ライセンスキー（サンドボックステストキー可）</label>
          <input id="licenseKey" placeholder="IY-XXXX-XXXX-XXXX-XXXX" />
        </div>
        <div>
          <label>端末表示名</label>
          <input id="deviceName" value="SDK Tester PC" />
        </div>
      </div>
      <div class="btns">
        <button onclick="callApi('/api/test/activate', 'l1Out', true)">1. Activate（認証＋JWT発行）</button>
        <button class="sec" onclick="callApi('/api/test/refresh', 'l1Out', true)">2. Refresh（失効確認＋更新）</button>
        <button class="err" onclick="callApi('/api/test/deactivate', 'l1Out', false)">3. Deactivate（端末枠解除）</button>
      </div>
      <pre id="l1Out">ここにレスポンスが表示されます</pre>
    </div>

    <div class="card">
      <h2><span class="badge">Level 2</span> オフライン Ed25519 署名トークン検証（通信ゼロ）</h2>
      <div class="grid">
        <div>
          <label>Ed25519 公開鍵 PEM（出品者画面の「公開鍵をコピー」）</label>
          <textarea id="publicKeyPem" placeholder="-----BEGIN PUBLIC KEY-----&#10;...&#10;-----END PUBLIC KEY-----"></textarea>
        </div>
        <div>
          <label>検証対象の JWT トークン（Activate / Entitlements 実行時に自動入力）</label>
          <textarea id="jwtToken" placeholder="eyJhbGciOiJFZERTQSIsInR5cCI6IkpXVCJ9..."></textarea>
        </div>
      </div>
      <div class="btns">
        <button class="ok" onclick="callVerify(false)">オフライン署名検証を実行</button>
        <button class="sec" onclick="callVerify(true)">改ざんトークン拒否テスト（失敗を確認）</button>
      </div>
      <pre id="l2Out">ここにオフライン検証結果が表示されます</pre>
    </div>

    <div class="card">
      <h2><span class="badge">Level 3</span> OAuth Device Flow ＋ 所有権（Entitlements）API</h2>
      <div class="btns">
        <button onclick="startDeviceFlow()">1. 8文字デバイスコード発行</button>
        <button class="sec" id="pollBtn" disabled onclick="pollOnce()">2. トークン取得（ポーリング）</button>
        <button class="ok" id="entBtn" disabled onclick="checkEntitlements()">3. 所有権 / Entitlements 照会</button>
      </div>
      <div id="deviceBox" class="codebox" style="display:none"></div>
      <pre id="l3Out">ここに Level 3 のレスポンスが表示されます</pre>
    </div>
  </div>

  <script>
    let currentDeviceCode = '';
    let currentAccessToken = '';
    let pollTimer = null;

    function commonPayload() {
      return {
        baseUrl: document.getElementById('baseUrl').value.trim(),
        productId: document.getElementById('productId').value.trim(),
        deviceId: document.getElementById('deviceId').value.trim(),
        deviceName: document.getElementById('deviceName').value.trim(),
        licenseKey: document.getElementById('licenseKey').value.trim(),
      };
    }

    async function postLocal(path, body) {
      const res = await fetch(path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      return res.json();
    }

    async function callApi(path, outId, captureToken) {
      const out = document.getElementById(outId);
      out.textContent = '通信中...';
      const res = await postLocal(path, commonPayload());
      out.textContent = JSON.stringify(res, null, 2);
      if (captureToken && res.data && res.data.token) {
        document.getElementById('jwtToken').value = res.data.token;
      }
    }

    async function callVerify(tamper) {
      const out = document.getElementById('l2Out');
      const res = await postLocal('/api/test/verify-offline', {
        ...commonPayload(),
        publicKeyPem: document.getElementById('publicKeyPem').value,
        token: document.getElementById('jwtToken').value.trim(),
        tamper,
      });
      out.textContent = JSON.stringify(res, null, 2);
    }

    async function startDeviceFlow() {
      if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
      const out = document.getElementById('l3Out');
      out.textContent = 'デバイスコード発行中...';
      const res = await postLocal('/api/test/oauth-device', commonPayload());
      out.textContent = JSON.stringify(res, null, 2);
      if (res.ok && res.data && res.data.device_code) {
        currentDeviceCode = res.data.device_code;
        document.getElementById('pollBtn').disabled = false;
        const box = document.getElementById('deviceBox');
        box.style.display = 'block';
        box.innerHTML =
          '<div>ブラウザで承認リンクを開き、以下のコードで承認してください（5秒おきに自動ポーリング中）:</div>' +
          '<div class="bigcode">' + res.data.user_code + '</div>' +
          '<div><a href="' + res.data.verification_uri_complete + '" target="_blank" rel="noopener noreferrer">' +
          res.data.verification_uri_complete + '</a></div>';
        pollTimer = setInterval(pollOnce, Math.max(3, Number(res.data.interval || 5)) * 1000);
      }
    }

    async function pollOnce() {
      if (!currentDeviceCode) return;
      const out = document.getElementById('l3Out');
      const res = await postLocal('/api/test/oauth-token', {
        ...commonPayload(),
        deviceCode: currentDeviceCode,
      });
      out.textContent = JSON.stringify(res, null, 2);
      if (res.status !== 428 && pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
      if (res.ok && res.data && res.data.access_token) {
        currentAccessToken = res.data.access_token;
        document.getElementById('entBtn').disabled = false;
        await checkEntitlements();
      }
    }

    async function checkEntitlements() {
      if (!currentAccessToken) return;
      const out = document.getElementById('l3Out');
      const res = await postLocal('/api/test/entitlements', {
        ...commonPayload(),
        accessToken: currentAccessToken,
      });
      out.textContent = JSON.stringify(res, null, 2);
      if (res.data && res.data.token) {
        document.getElementById('jwtToken').value = res.data.token;
      }
    }
  </script>
</body>
</html>`

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = []
    req.on('data', c => chunks.push(c))
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'))
      } catch (e) {
        reject(e)
      }
    })
    req.on('error', reject)
  })
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'GET' && (req.url === '/' || req.url === '/index.html')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
    res.end(HTML)
    return
  }

  if (req.method === 'POST' && req.url?.startsWith('/api/test/')) {
    try {
      const body = await readJsonBody(req)
      const client = new IndieyardStoreClient({
        baseUrl: body.baseUrl,
        productId: body.productId,
        publicKeyPem: body.publicKeyPem,
      })

      let result
      if (req.url === '/api/test/activate') {
        result = await client.activateLicense({
          licenseKey: body.licenseKey,
          deviceId: body.deviceId,
          deviceName: body.deviceName,
        })
      } else if (req.url === '/api/test/refresh') {
        result = await client.refreshLicense({
          licenseKey: body.licenseKey,
          deviceId: body.deviceId,
        })
      } else if (req.url === '/api/test/deactivate') {
        result = await client.deactivateLicense({
          licenseKey: body.licenseKey,
          deviceId: body.deviceId,
        })
      } else if (req.url === '/api/test/verify-offline') {
        let token = String(body.token || '')
        if (body.tamper && token.length > 8) {
          token = token.slice(0, -4) + (token.endsWith('AAAA') ? 'BBBB' : 'AAAA')
        }
        result = {
          tamperedInput: Boolean(body.tamper),
          ...client.verifyOfflineToken({
            token,
            deviceId: body.deviceId,
            publicKeyPem: body.publicKeyPem,
          }),
        }
      } else if (req.url === '/api/test/oauth-device') {
        result = await client.startDeviceAuth({
          deviceId: body.deviceId,
          deviceName: body.deviceName,
        })
      } else if (req.url === '/api/test/oauth-token') {
        result = await client.pollDeviceToken({ deviceCode: body.deviceCode })
      } else if (req.url === '/api/test/entitlements') {
        result = await client.getEntitlements({ accessToken: body.accessToken })
      } else {
        res.writeHead(404, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify({ error: 'Not found' }))
        return
      }

      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify(result))
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ ok: false, error: err instanceof Error ? err.message : 'Unexpected error' }))
    }
    return
  }

  res.writeHead(404)
  res.end('Not found')
})

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Indieyard Store License API Tester running at http://127.0.0.1:${PORT}`)
})
