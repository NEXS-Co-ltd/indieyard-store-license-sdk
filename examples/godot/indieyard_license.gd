extends Node
class_name IndieyardLicenseClient

## Minimal Godot 4 client for Indieyard Store License API (Level 1 / Level 3)
@export var store_base_url: String = "https://store.indieyard.games"
@export var product_id: String = "YOUR_PRODUCT_ID"

signal license_checked(result: Dictionary)
signal device_code_ready(result: Dictionary)

func activate_license(license_key: String) -> void:
	var http := HTTPRequest.new()
	add_child(http)
	http.request_completed.connect(func(_res: int, code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
		http.queue_free()
		var parsed: Variant = JSON.parse_string(body.get_string_from_utf8())
		if parsed is Dictionary:
			parsed["http_status"] = code
			license_checked.emit(parsed)
		else:
			license_checked.emit({"valid": false, "code": "PARSE_ERROR", "http_status": code})
	)

	var payload := {
		"product_id": product_id,
		"license_key": license_key.strip_edges(),
		"device_id": OS.get_unique_id(),
		"device_name": OS.get_name(),
	}
	var url := store_base_url.trim_suffix("/") + "/api/v1/licenses/activate"
	http.request(url, ["Content-Type: application/json"], HTTPClient.METHOD_POST, JSON.stringify(payload))

func start_device_flow() -> void:
	var http := HTTPRequest.new()
	add_child(http)
	http.request_completed.connect(func(_res: int, code: int, _headers: PackedStringArray, body: PackedByteArray) -> void:
		http.queue_free()
		var parsed: Variant = JSON.parse_string(body.get_string_from_utf8())
		if parsed is Dictionary:
			parsed["http_status"] = code
			device_code_ready.emit(parsed)
		else:
			device_code_ready.emit({"error": "parse_error", "http_status": code})
	)

	var payload := {
		"product_id": product_id,
		"device_id": OS.get_unique_id(),
		"device_name": OS.get_name(),
	}
	var url := store_base_url.trim_suffix("/") + "/api/v1/oauth/device"
	http.request(url, ["Content-Type: application/json"], HTTPClient.METHOD_POST, JSON.stringify(payload))
