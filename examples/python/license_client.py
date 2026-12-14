"""Minimal zero-dependency Python client for Indieyard Store License API (Level 1 / Level 3).
Works with Python 3.9+ and Ren'Py / Pygame / desktop tools.
"""
import json
import platform
import time
import urllib.error
import urllib.request


class IndieyardLicenseClient:
    def __init__(self, product_id: str, base_url: str = "https://store.indieyard.games"):
        self.product_id = product_id
        self.base_url = base_url.rstrip("/")

    def _request(self, method: str, path: str, body: dict | None = None, headers: dict | None = None) -> tuple[int, dict]:
        req_headers = {"Content-Type": "application/json", **(headers or {})}
        data = json.dumps(body).encode("utf-8") if body is not None else None
        req = urllib.request.Request(f"{self.base_url}{path}", data=data, headers=req_headers, method=method)
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                return resp.status, json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as err:
            raw = err.read().decode("utf-8", errors="replace")
            try:
                return err.code, json.loads(raw)
            except Exception:
                return err.code, {"valid": False, "code": "HTTP_ERROR", "message": raw}

    def activate_license(self, license_key: str, device_id: str, device_name: str | None = None) -> tuple[int, dict]:
        return self._request(
            "POST",
            "/api/v1/licenses/activate",
            {
                "product_id": self.product_id,
                "license_key": license_key.strip(),
                "device_id": device_id,
                "device_name": device_name or platform.node(),
            },
        )

    def start_device_flow(self, device_id: str) -> tuple[int, dict]:
        return self._request(
            "POST",
            "/api/v1/oauth/device",
            {"product_id": self.product_id, "device_id": device_id, "device_name": platform.node()},
        )

    def poll_device_token(self, device_code: str) -> tuple[int, dict]:
        return self._request("POST", "/api/v1/oauth/token", {"device_code": device_code})

    def get_entitlements(self, access_token: str) -> tuple[int, dict]:
        return self._request(
            "GET",
            f"/api/v1/entitlements?product_id={self.product_id}",
            headers={"Authorization": f"Bearer {access_token}"},
        )


if __name__ == "__main__":
    # Quick manual test example
    client = IndieyardLicenseClient(
        product_id="YOUR_PRODUCT_ID",
        base_url="https://stg-store.indieyard.games",
    )
    status, res = client.activate_license("IY-TEST-XXXX-XXXX-XXXX", device_id="python-demo-pc")
    print(f"HTTP {status}:", json.dumps(res, ensure_ascii=False, indent=2))
