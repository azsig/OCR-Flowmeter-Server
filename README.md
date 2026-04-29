# OCR-Flowmeter-Server

Simple Express.js server that receives images sent by an **ESPCam** and saves them locally.

## Requirements

- Node.js >= 18
- npm

## Installation

```bash
npm install
```

## Running the Server

```bash
npm start
```

The server starts on port **3000** by default. Override with the `PORT` environment variable:

```bash
PORT=8080 npm start
```

Uploaded images are saved to the `uploads/` folder in the project root (created automatically).

## API

### `GET /`

Health check.

**Response:**
```json
{ "status": "ok", "message": "OCR Flowmeter Server is running" }
```

---

### `POST /upload`

Receive an image from the ESPCam.

| Field  | Type | Description |
|--------|------|-------------|
| `image` | file (multipart/form-data) | JPEG/PNG/BMP image captured by the ESPCam |

**Success response (200):**
```json
{
  "success": true,
  "message": "Image saved successfully",
  "filename": "espcam_1714000000000.jpg",
  "size": 12345
}
```

**Error response (400):**
```json
{ "success": false, "message": "No image file received" }
```

## ESPCam Arduino Example (HTTP POST)

```cpp
#include <Arduino.h>
#include <WiFi.h>
#include <HTTPClient.h>
#include "esp_camera.h"

const char* ssid      = "YOUR_SSID";
const char* password  = "YOUR_PASSWORD";
const char* serverUrl = "http://<server-ip>:3000/upload";

void sendPhoto(camera_fb_t* fb) {
  if (!fb) return;

  HTTPClient http;
  http.begin(serverUrl);

  String boundary = "----ESPCamBoundary";
  String head = "--" + boundary + "\r\n"
                "Content-Disposition: form-data; name=\"image\"; filename=\"photo.jpg\"\r\n"
                "Content-Type: image/jpeg\r\n\r\n";
  String tail = "\r\n--" + boundary + "--\r\n";

  uint32_t imageLen = fb->len;
  uint32_t totalLen = head.length() + imageLen + tail.length();

  http.addHeader("Content-Type", "multipart/form-data; boundary=" + boundary);
  http.addHeader("Content-Length", String(totalLen));

  // Build and send request
  WiFiClient* client = http.getStreamPtr();
  client->print(head);
  client->write(fb->buf, fb->len);
  client->print(tail);

  int httpCode = http.POST((uint8_t*)nullptr, 0); // trigger POST; body already written via stream
  http.end();
}
```

> For a complete ESPCam upload example, refer to the [ESP32 Camera documentation](https://docs.espressif.com/projects/esp-idf/en/latest/esp32/api-reference/peripherals/camera.html).
