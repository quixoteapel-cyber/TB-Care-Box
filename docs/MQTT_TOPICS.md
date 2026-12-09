# 📡 MQTT Topics — TB Care Box

Dokumentasi lengkap topik MQTT, payload format, dan konfigurasi broker untuk TB Care Box.

---

## 📑 Daftar Isi
- [Broker Configuration](#-broker-configuration)
- [Topic Structure](#-topic-structure)
- [Payload Schemas](#-payload-schemas)
- [Communication Flows](#-communication-flows)
- [Client Setup](#-client-setup)
- [Testing Tools](#-testing-tools)
- [Security Best Practices](#-security-best-practices)

---

## 🌐 Broker Configuration

### EMQX Cloud Serverless (Production)

| Parameter | ESP32 | Web Dashboard |
|-----------|-------|---------------|
| **Host** | `r1166a60.aka.eu-central-1.emqxsl.com` | sama |
| **Port** | `8883` (MQTT over TLS) | `8084` (WebSocket over TLS) |
| **Protocol** | MQTT | WSS |
| **Username** | `esp32_box` | `esp32_box` |
| **Password** | `tbcare123` | `tbcare123` |
| **CA Cert** | Wajib (download dari EMQX) | Otomatis (browser) |

### HiveMQ Public (Development Only)

| Parameter | ESP32 | Web |
|-----------|-------|-----|
| **Host** | `broker.hivemq.com` | sama |
| **Port** | `1883` (TCP) | `8884` (WSS) |
| **Auth** | Tidak ada | Tidak ada |

> ⚠️ **Jangan pakai public broker untuk production** — siapa pun bisa subscribe/publish.

---

## 📋 Topic Structure

Semua topic menggunakan prefix `carebox/pasien/`:

```
carebox/
└── pasien/
    ├── status          ← ESP32 → Web (heartbeat)
    ├── request         ← Web → ESP32 (perintah)
    ├── sync            ← Web → ESP32 (data pasien+jadwal)
    ├── access          ← ESP32 → Web (log granted)
    ├── denied          ← ESP32 → Web (log denied)
    └── scan_result     ← ESP32 → Web (hasil scan RFID)
```

### Tabel Ringkasan

| Topic | Arah | QoS | Frekuensi | Fungsi |
|-------|------|-----|-----------|--------|
| `status` | ESP → Web | 0 | 30 detik | Heartbeat device |
| `request` | Web → ESP | 1 | On-demand | Perintah ke device |
| `sync` | Web → ESP | 1 | On-demand | Sync pasien + jadwal |
| `access` | ESP → Web | 1 | Setiap granted | Log akses valid |
| `denied` | ESP → Web | 1 | Setiap denied | Log akses ditolak |
| `scan_result` | ESP → Web | 1 | Setiap scan mode | Hasil registrasi RFID |

---

## 📨 Payload Schemas

### 1. `carebox/pasien/status` (ESP → Web)

Heartbeat device setiap 30 detik.

**Payload:**
```json
{
  "device": "TBBOX-001",
  "online": true,
  "ip": "192.168.0.2",
  "rssi": -55,
  "firmware": "1.0.0",
  "timeSynced": true,
  "patients": 2,
  "schedules": 2,
  "doorOpen": false,
  "scanMode": false,
  "uptime": 3600
}
```

**Field:**

| Field | Type | Keterangan |
|-------|------|------------|
| `device` | string | Device ID |
| `online` | bool | Selalu `true` saat publish |
| `ip` | string | IP ESP32 |
| `rssi` | int | WiFi signal (dBm) |
| `firmware` | string | Versi firmware |
| `timeSynced` | bool | NTP status |
| `patients` | int | Jumlah pasien di cache |
| `schedules` | int | Jumlah jadwal di cache |
| `doorOpen` | bool | Status pintu |
| `scanMode` | bool | Mode registrasi RFID |
| `uptime` | int | Uptime (detik) |

---

### 2. `carebox/pasien/request` (Web → ESP)

Perintah dari dashboard ke ESP32.

**Payload:**
```json
{}
```

**Atau:**
```json
{ "action": "scan_rfid" }
```

**Atau:**
```json
{ "action": "sync_config" }
```

**Action:**

| Action | Fungsi |
|--------|--------|
| *(kosong)* | Minta status terbaru |
| `scan_rfid` | Masuk mode registrasi RFID (30 detik) |
| `sync_config` | Minta ESP32 publish status ulang |

---

### 3. `carebox/pasien/sync` (Web → ESP)

Kirim data pasien + jadwal ke ESP32.

**Payload:**
```json
{
  "patients": [
    {
      "uid": "895CDEE6",
      "name": "Budi Santoso",
      "patientId": "PAT-001",
      "active": true
    }
  ],
  "schedules": [
    {
      "schedule_id": "3WMzlH7guuq0l8cNcMaH",
      "patientId": "PAT-001",
      "startUnix": 1796852460,
      "endUnix": 1796852820,
      "medicine": "Obat TB"
    }
  ]
}
```

**Field Patients:**

| Field | Type | Wajib | Keterangan |
|-------|------|-------|------------|
| `uid` | string | ✅ | RFID UID (uppercase) |
| `name` | string | ✅ | Nama pasien |
| `patientId` | string | ✅ | Patient ID |
| `active` | bool | ✅ | Status aktif |

**Field Schedules:**

| Field | Type | Wajib | Keterangan |
|-------|------|-------|------------|
| `schedule_id` | string | ✅ | **Document ID dari Firestore** |
| `patientId` | string | ✅ | Relasi ke pasien |
| `startUnix` | int | ✅ | Epoch seconds (UTC) |
| `endUnix` | int | ✅ | Epoch seconds (UTC) |
| `medicine` | string | ✅ | Nama obat |

> ⚠️ **`schedule_id` WAJIB** — dipakai untuk membuat `therapy_records`. Kalau kosong, therapy record tidak akan dibuat.

**Contoh Generate `startUnix`:**

```javascript
const nowSec = Math.floor(Date.now() / 1000);
const [h, m] = medication_time.split(":").map(Number);
const d = new Date();
d.setHours(h, m, 0, 0);
// Kalau sudah lewat window, maju ke besok
if (d.getTime() / 1000 + lateMinutes * 60 < nowSec) {
  d.setDate(d.getDate() + 1);
}
const startUnix = Math.floor(d.getTime() / 1000);
```

---

### 4. `carebox/pasien/access` (ESP → Web)

Log akses **granted** (berhasil).

**Payload:**
```json
{
  "event_id": "TBBOX-001-1234-5678",
  "device_id": "TBBOX-001",
  "uid": "895CDEE6",
  "rfid_uid": "895CDEE6",
  "patient_id": "PAT-001",
  "patientId": "PAT-001",
  "patient_name": "Budi Santoso",
  "name": "Budi Santoso",
  "granted": true,
  "status": "granted",
  "reason": "valid_schedule",
  "is_admin": false,
  "role": "patient",
  "schedule_id": "3WMzlH7guuq0l8cNcMaH",
  "notes": "Akses berhasil - obat diambil",
  "ts": 1796852500,
  "timestamp": 1796852500
}
```

**Reason untuk Granted:**

| Reason | Keterangan |
|--------|------------|
| `valid_schedule` | Dalam window jadwal pasien |
| `admin_access` | Admin tap kartu (bebas akses) |

---

### 5. `carebox/pasien/denied` (ESP → Web)

Log akses **denied** (ditolak).

**Payload:**
```json
{
  "event_id": "TBBOX-001-9876-5432",
  "device_id": "TBBOX-001",
  "uid": "AABBCCDD",
  "rfid_uid": "AABBCCDD",
  "patient_id": "",
  "patient_name": "",
  "granted": false,
  "status": "denied",
  "reason": "unknown_card",
  "is_admin": false,
  "role": "patient",
  "notes": "Akses ditolak",
  "ts": 1796852600,
  "timestamp": 1796852600
}
```

**Reason untuk Denied:**

| Reason | Keterangan |
|--------|------------|
| `unknown_card` | UID tidak terdaftar |
| `inactive_patient` | Pasien nonaktif |
| `outside_schedule` | Di luar window jadwal |
| `invalid_time` | NTP belum sync |
| `configuration_unavailable` | Cache kosong (belum sync) |

---

### 6. `carebox/pasien/scan_result` (ESP → Web)

Hasil scan RFID saat mode registrasi.

**Payload:**
```json
{
  "device": "TBBOX-001",
  "uid": "895CDEE6",
  "ts": 1796852700
}
```

**Kegunaan:** Dashboard bisa auto-fill UID ke form tambah pasien.

---

## 🔄 Communication Flows

### Flow 1: Boot & Heartbeat

```
ESP32 Boot
  ↓
WiFi Connect
  ↓
NTP Sync
  ↓
MQTT Connect (TLS 8883 + Auth)
  ↓
Subscribe: carebox/pasien/sync, carebox/pasien/request
  ↓
Publish: carebox/pasien/status (heartbeat)
  ↓
Setiap 30 detik: Publish status lagi
```

### Flow 2: Sync Pasien + Jadwal

```
Admin tambah pasien di dashboard
  ↓
Dashboard simpan ke Firestore
  ↓
Dashboard publish: carebox/pasien/sync
  ↓
ESP32 terima payload
  ↓
Parse patients + schedules → cache di RAM
  ↓
Publish status (patients=N, schedules=M)
  ↓
Dashboard terima status → update UI
```

### Flow 3: Tap Kartu RFID

```
Pasien tap kartu
  ↓
ESP32 baca UID
  ↓
Cek timeSynced? → tidak: publish denied (invalid_time)
  ↓
Cek cache kosong? → ya: publish denied (configuration_unavailable)
  ↓
Cek UID admin? → ya: publish access (admin_access) + buka pintu
  ↓
Cari patient by UID → tidak: publish denied (unknown_card)
  ↓
Cek patient active → tidak: publish denied (inactive_patient)
  ↓
Cek window jadwal → tidak: publish denied (outside_schedule)
  ↓
Valid! → publish access (valid_schedule) + buka pintu + buzzer 1x
  ↓
Dashboard terima access → simpan access_logs
  ↓
Kalau granted + patient + schedule_id → buat therapy_records
```

### Flow 4: RFID Registration

```
Admin klik "Scan RFID" di dashboard
  ↓
Dashboard publish: {action: "scan_rfid"}
  ↓
ESP32 masuk scan mode (30 detik)
  ↓
Pasien tap kartu
  ↓
ESP32 publish: carebox/pasien/scan_result
  ↓
Dashboard terima UID → auto-fill form
  ↓
Admin simpan pasien
```

### Flow 5: Alarm Pengingat

```
Window jadwal masuk (2 menit sebelum jam)
  ↓
ESP32 cek setiap 1 detik
  ↓
Kalau inWindow & belum taken:
  - beepReminder() 4x
  - LCD: "Minum Obat!"
  - Set alarmActive = true
  ↓
Setiap 30 detik: beep 4x lagi
  ↓
Pasien tap kartu (granted)
  ↓
taken = true, alarmActive = false
  ↓
Alarm berhenti
```

---

## 🔧 Client Setup

### ESP32 (`tbcare.ino`)

```cpp
// Config
const char* MQTT_SERVER = "r1166a60.aka.eu-central-1.emqxsl.com";
const uint16_t MQTT_PORT = 8883;
const char* MQTT_USER    = "esp32_box";
const char* MQTT_PASS    = "tbcare123";
const char* MQTT_CLIENT_ID = "TBBOX-001";

// Topics
const char* TOPIC_STATUS       = "carebox/pasien/status";
const char* TOPIC_REQUEST      = "carebox/pasien/request";
const char* TOPIC_SYNC         = "carebox/pasien/sync";
const char* TOPIC_LOG_ACCESS   = "carebox/pasien/access";
const char* TOPIC_LOG_DENIED   = "carebox/pasien/denied";
const char* TOPIC_SCAN_RESULT  = "carebox/pasien/scan_result";

// Connection
WiFiClientSecure secureClient;
PubSubClient mqtt(secureClient);

secureClient.setCACert(ROOT_CA);
mqtt.setServer(MQTT_SERVER, MQTT_PORT);
mqtt.setKeepAlive(30);
mqtt.setBufferSize(4096);  // payload up to 4KB

if (mqtt.connect(cid, MQTT_USER, MQTT_PASS)) {
  mqtt.subscribe(TOPIC_SYNC);
  mqtt.subscribe(TOPIC_REQUEST);
}
```

### Web Dashboard (`config.js`)

```javascript
export const mqttConfig = {
  url:      "wss://r1166a60.aka.eu-central-1.emqxsl.com:8084/mqtt",
  username: "esp32_box",
  password: "tbcare123",
  clientId: "tbcare_dash_" + Math.random().toString(16).substring(2, 10),
  options: {
    reconnectPeriod: 3000,
    keepAlive:       60,
    clean:           true,
    connectTimeout:  10000
  }
};
```

### Web Dashboard (`mqtt.js`)

```javascript
import mqtt from "mqtt";
import { mqttConfig, TOPICS } from "./config.js";

const client = mqtt.connect(mqttConfig.url, {
  clientId: mqttConfig.clientId,
  username: mqttConfig.username,
  password: mqttConfig.password,
  ...mqttConfig.options
});

client.on("connect", () => {
  [TOPICS.access, TOPICS.denied, TOPICS.status].forEach(t => {
    client.subscribe(t, { qos: 1 });
  });
  client.publish(TOPICS.request, JSON.stringify({}));
});
```

---

## 🧪 Testing Tools

### 1. MQTTX (Recommended)

[Download MQTTX](https://mqttx.app/) — GUI client cross-platform.

**Setup:**

| Parameter | Value |
|-----------|-------|
| Name | `TB Care Test` |
| Host | `r1166a60.aka.eu-central-1.emqxsl.com` |
| Port | `8883` |
| Username | `esp32_box` |
| Password | `tbcare123` |
| SSL/TLS | ✅ ON |
| CA File | (download dari EMQX) |

**Subscribe Topics:**
```
carebox/pasien/#
```

**Test Publish Sync:**

Topic: `carebox/pasien/sync`
Payload:
```json
{
  "patients": [
    { "uid": "895CDEE6", "name": "Test", "patientId": "PAT-001", "active": true }
  ],
  "schedules": [
    { "schedule_id": "test123", "patientId": "PAT-001", "startUnix": 1796852460, "endUnix": 1796852820, "medicine": "Obat" }
  ]
}
```

### 2. MQTT Explorer

[Download](http://mqtt-explorer.com/) — visualisasi topic tree.

**Setup:**

- Host: `r1166a60.aka.eu-central-1.emqxsl.com`
- Port: `8883`
- Username: `esp32_box`
- Password: `tbcare123`
- TLS: ON

### 3. Command Line (mosquitto)

```bash
# Subscribe (TLS)
mosquitto_sub -h r1166a60.aka.eu-central-1.emqxsl.com \
  -p 8883 --cafile emqx-ca.pem \
  -u esp32_box -P tbcare123 \
  -t "carebox/pasien/#" -v

# Publish request
mosquitto_pub -h r1166a60.aka.eu-central-1.emqxsl.com \
  -p 8883 --cafile emqx-ca.pem \
  -u esp32_box -P tbcare123 \
  -t "carebox/pasien/request" -m '{}'
```

### 4. Browser Console (Web Dashboard)

```javascript
// Setelah login, cek state
console.log(tbcare.state.mqttConnected);  // true/false
console.log(tbcare.client.connected);     // true/false

// Manual publish test
tbcare.client.publish("carebox/pasien/request", JSON.stringify({}));
```

---

## 🔐 Security Best Practices

### 1. Gunakan TLS + Auth (WAJIB untuk Production)

| Mode | Enkripsi | Auth | Cocok |
|------|----------|------|-------|
| TCP 1883 | ❌ | ❌ | Prototipe |
| TCP 1883 + Auth | ❌ | ✅ | Development |
| TLS 8883 + Auth | ✅ | ✅ | **Production** ✅ |

### 2. Client ID Unik

Setiap device harus pakai Client ID berbeda:

```cpp
String cid = String("TBBOX-001") + "-" + String((uint32_t)ESP.getEfuseMac(), HEX);
```

Kalau 2 device pakai ID sama → saling disconnect.

### 3. ACL (Access Control List) di EMQX

Di EMQX Console → Access Control → Authorization:

| Client | Topic | Permission |
|--------|-------|------------|
| `esp32_box` | `carebox/pasien/status` | publish |
| `esp32_box` | `carebox/pasien/access` | publish |
| `esp32_box` | `carebox/pasien/denied` | publish |
| `esp32_box` | `carebox/pasien/sync` | subscribe |
| `esp32_box` | `carebox/pasien/request` | subscribe |
| `web_dash` | `carebox/pasien/#` | both |

### 4. Jangan Hardcode Credentials di Repo Public

Kalau repo public:

- `.gitignore` → exclude `config.js`
- Pakai `config.example.js` sebagai template
- Isi kredensial via GitHub Secrets (untuk CI/CD)

> ⚠️ Firebase config **aman** di-public (API key dilindungi Rules). Tapi MQTT username/password **jangan**.

---

## 📊 QoS (Quality of Service)

| QoS | Jaminan | Dipakai untuk |
|-----|---------|---------------|
| 0 | At most once | Status, heartbeat |
| 1 | At least once | Sync, access log |
| 2 | Exactly once | (tidak dipakai) |

**QoS 1** sudah cukup karena:
- Kalau duplikat → idempotent via `event_id`
- `setDoc(..., {merge: true})` → aman dari duplikasi

---

## 🐞 Troubleshooting

### ESP32 `rc=5` (Not authorized)

- ❌ Username/password salah
- ❌ SNI mismatch (multi-tenant broker)
- ❌ Client ID duplikat
- ✅ Fix: cek kredensial di EMQX Console, pakai domain lengkap

### ESP32 `rc=-2` (TLS fail)

- ❌ CA cert salah/terpotong
- ❌ NTP belum sync (cert expired)
- ✅ Fix: paste CA lengkap, tunggu NTP sync

### Dashboard `Not authorized`

- ❌ Username/password di `config.js` beda dengan ESP32
- ❌ Pakai port TCP (1883) bukan WSS (8084)
- ✅ Fix: samakan kredensial, pakai `wss://` + 8084

### Sync tidak sampai ke ESP32

- ❌ ESP32 belum subscribe
- ❌ Payload > 4KB (buffer limit)
- ✅ Fix: cek Serial Monitor `[MQTT] Subscribed:`, perkecil payload

### Therapy Records kosong

- ❌ Tap di luar window (denied)
- ❌ `schedule_id` kosong di payload
- ✅ Fix: tap dalam window, cek Preview Payload

---

## 📚 Referensi

- [MQTT Essentials](https://www.hivemq.com/mqtt-essentials/)
- [EMQX Documentation](https://docs.emqx.com/)
- [PubSubClient Library](https://pubsubclient.knolleary.net/)
- [MQTT.js Documentation](https://github.com/mqttjs/MQTT.js)

---

<div align="center">

**📡 MQTT Configuration Complete!**

Lanjut ke [TROUBLESHOOTING.md](TROUBLESHOOTING.md) untuk solusi error umum.

</div>
