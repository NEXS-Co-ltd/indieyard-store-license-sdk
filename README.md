# Indieyard Store License API Tester & SDK Examples

[Indieyard Store](https://store.indieyard.games) の **購入チェック API（Level 1 / Level 2 / Level 3）** の接続動作をローカルですぐ試せるテストソフト（GUI・CLI）と、主要ゲームエンジン向けのコピペ実装サンプル集です。

- **依存パッケージ 0 個**（Node.js 20 以上だけでそのまま起動・`npm install` 不要）
- **MIT ライセンス**（商用・同人インディーゲームへの組み込み自由）
- **Level 1**（オンライン・ライセンスキー認証）、**Level 2**（Ed25519 オフライン署名 JWT 検証＋改ざん拒否テスト）、**Level 3**（OAuth Device Flow 8文字コード認証＋所有権 API）すべてに対応

---

## 1. 接続テスト用 GUI ソフトを起動する（30秒）

```bash
node tester/gui-server.mjs
```

ブラウザで **`http://127.0.0.1:4173`** を開くと、以下の検証をすべてボタン操作で試せます。

1. **共通設定**：接続先（`stg-store.indieyard.games` / `store.indieyard.games`）と、出品者画面で発行された **`product_id`** を入力
2. **Level 1 テスト**：出品者画面の **サンドボックステストキー**（正常キー／台数超過キー／返金失効キー）を入力して `Activate` / `Refresh` / `Deactivate` を実行
3. **Level 2 テスト**：出品者画面からコピーした **Ed25519 公開鍵 PEM** を貼り付け、ネットワーク通信ゼロのオフライン検証と「改ざんトークン拒否テスト」を確認
4. **Level 3 テスト**：8文字デバイスコードを発行 → ブラウザで承認 → 自動ポーリングで `access_token` 取得 → `GET /api/v1/entitlements` で所有権を確認

---

## 2. CLI（コマンドライン）でテストする

### Level 1 / Level 2 テスト
```bash
node tester/cli.mjs \
  --base-url https://stg-store.indieyard.games \
  --product-id YOUR_PRODUCT_ID \
  --license-key IY-XXXX-XXXX-XXXX-XXXX \
  --device-id my-test-pc
```

### Level 3（OAuth Device Flow）テスト
```bash
node tester/cli.mjs \
  --mode oauth \
  --base-url https://stg-store.indieyard.games \
  --product-id YOUR_PRODUCT_ID
```

---

## 3. 収録ファイル一覧

| パス | 内容 |
|---|---|
| `src/indieyard-client.mjs` | Node.js / Electron / RPGツクールMZ・MV 向け 依存ゼロクライアント（Level 1〜3 完全対応） |
| `tester/gui-server.mjs` | ブラウザ UI で全 API とオフライン署名検証を試せる接続テストソフト |
| `tester/cli.mjs` | ターミナルから自動疎通テストできる CLI ツール |
| `examples/unity/IndieyardLicenseClient.cs` | Unity（C# / `UnityWebRequest`）向け実装サンプル |
| `examples/godot/indieyard_license.gd` | Godot 4（GDScript / `HTTPRequest`）向け実装サンプル |
| `examples/python/license_client.py` | Python / Ren'Py / Pygame 向け標準ライブラリのみの実装サンプル |

---

## 4. API リファレンス

詳細な仕様・エラーコード一覧・各レベルの違いについては、ストア内の公式ガイドをご確認ください。
- https://store.indieyard.games/docs/license-api

## License

MIT License — Copyright (c) 2026 NEXS Co., Ltd.
