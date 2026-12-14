using System;
using System.Collections;
using System.Text;
using UnityEngine;
using UnityEngine.Networking;

namespace Indieyard.Store
{
    /// <summary>
    /// Minimal Unity client for Indieyard Store License API (Level 1 / Level 3).
    /// Attach to a bootstrap GameObject and configure storeBaseUrl + productId in the Inspector.
    /// </summary>
    public class IndieyardLicenseClient : MonoBehaviour
    {
        [Header("Indieyard Store Settings")]
        public string storeBaseUrl = "https://store.indieyard.games";
        public string productId = "YOUR_PRODUCT_ID";

        [Serializable]
        private class ActivateRequest
        {
            public string product_id;
            public string license_key;
            public string device_id;
            public string device_name;
        }

        [Serializable]
        public class LicenseResponse
        {
            public bool valid;
            public string status;
            public string code;
            public string message;
            public string[] entitlements;
            public int activations_used;
            public int max_activations;
            public string token;
            public string token_expires_at;
        }

        [Serializable]
        private class DeviceAuthRequest
        {
            public string product_id;
            public string device_id;
            public string device_name;
        }

        [Serializable]
        public class DeviceAuthResponse
        {
            public string device_code;
            public string user_code;
            public string verification_uri;
            public string verification_uri_complete;
            public int expires_in;
            public int interval;
        }

        /// <summary>
        /// Level 1: Activate or verify a license key on this device.
        /// </summary>
        public IEnumerator ActivateLicense(string licenseKey, Action<LicenseResponse> onDone)
        {
            var reqObj = new ActivateRequest
            {
                product_id = productId,
                license_key = licenseKey.Trim(),
                device_id = SystemInfo.deviceUniqueIdentifier,
                device_name = SystemInfo.deviceName
            };

            string json = JsonUtility.ToJson(reqObj);
            string url = storeBaseUrl.TrimEnd('/') + "/api/v1/licenses/activate";

            using var req = new UnityWebRequest(url, "POST");
            byte[] bodyRaw = Encoding.UTF8.GetBytes(json);
            req.uploadHandler = new UploadHandlerRaw(bodyRaw);
            req.downloadHandler = new DownloadHandlerBuffer();
            req.SetRequestHeader("Content-Type", "application/json");
            req.timeout = 15;

            yield return req.SendWebRequest();

            string responseText = req.downloadHandler?.text ?? "{}";
            var parsed = JsonUtility.FromJson<LicenseResponse>(responseText) ?? new LicenseResponse
            {
                valid = false,
                code = "NETWORK_ERROR",
                message = req.error
            };
            onDone?.Invoke(parsed);
        }

        /// <summary>
        /// Level 3 Step 1: Start OAuth Device Flow and open verification_uri_complete in the player's browser.
        /// </summary>
        public IEnumerator StartDeviceFlow(Action<DeviceAuthResponse> onDone)
        {
            var reqObj = new DeviceAuthRequest
            {
                product_id = productId,
                device_id = SystemInfo.deviceUniqueIdentifier,
                device_name = SystemInfo.deviceName
            };

            string json = JsonUtility.ToJson(reqObj);
            string url = storeBaseUrl.TrimEnd('/') + "/api/v1/oauth/device";

            using var req = new UnityWebRequest(url, "POST");
            req.uploadHandler = new UploadHandlerRaw(Encoding.UTF8.GetBytes(json));
            req.downloadHandler = new DownloadHandlerBuffer();
            req.SetRequestHeader("Content-Type", "application/json");
            req.timeout = 15;

            yield return req.SendWebRequest();

            var parsed = JsonUtility.FromJson<DeviceAuthResponse>(req.downloadHandler?.text ?? "{}");
            onDone?.Invoke(parsed);
        }
    }
}
