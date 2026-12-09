# 📄 README.md - TB CARE BOX

<h1 align="center">💊 TB CARE BOX</h1>

<p align="center">
  <img src="assets/img/dashboard-preview.png" alt="TB Care Box Dashboard Preview" width="700"/>
</p>

<p align="center">
  <em>Sistem Smart Medicine Box berbasis ESP32, RFID, MQTT, dan Firebase untuk monitoring kepatuhan jadwal terapi pasien TB</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/last%20update-2026-brightgreen" />
  <img src="https://img.shields.io/badge/language-HTML%20%7C%20CSS%20%7C%20JavaScript-blue" />
  <img src="https://img.shields.io/badge/hardware-ESP32-informational" />
  <img src="https://img.shields.io/badge/backend-Firebase-orange" />
  <img src="https://img.shields.io/badge/protocol-MQTT-green" />
  <img src="https://img.shields.io/badge/broker-EMQX%20Cloud-purple" />
  <img src="https://img.shields.io/badge/platform-GitHub%20Pages-lightgrey" />
  <img src="https://img.shields.io/badge/status-Active-success" />
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/license-MIT-blue" alt="License: MIT" />
  </a>
</p>

---

## 📑 Daftar Isi
- [✨ Overview](#-overview)
- [🌐 Live Demo](#-live-demo)
- [📊 Parameter yang Dimonitor](#-parameter-yang-dimonitor)
- [🎯 Fitur Dashboard](#-fitur-dashboard)
- [🏗️ System Architecture](#%EF%B8%8F-system-architecture)
- [📁 Project Structure](#-project-structure)
- [⚙️ Installation](#%EF%B8%8F-installation)
- [🚀 Usage](#-usage)
- [📦 Dependencies](#-dependencies)
- [🔧 Configuration](#-configuration)
- [🔌 Hardware Wiring](#-hardware-wiring)
- [🔐 Firebase Setup](#-firebase-setup)
- [📡 MQTT Topics](#-mqtt-topics)
- [🐞 Troubleshooting](#-troubleshooting)
- [🤝 Contributing](#-contributing)
- [📄 License](#-license)

---

## ✨ Overview

**TB Care Box** adalah sistem **Smart Medicine Box** untuk membantu monitoring kepatuhan jadwal terapi pasien Tuberculosis (TB). Menggunakan **ESP32** sebagai otak perangkat, **RFID RC522** untuk identifikasi pasien, **servo SG90** sebagai pengunci pintu, dan **LCD I2C 16x2** untuk antarmuka lokal.

Sistem terintegrasi dengan:

- **EMQX Cloud** sebagai MQTT broker (TLS + Auth)
- **Firebase Authentication** untuk login Admin/Staff
- **Cloud Firestore** untuk database pasien, jadwal, dan log akses
- **GitHub Pages** untuk hosting dashboard

### 🎯 Cara Kerja

1. **Admin** mendaftarkan pasien + UID kartu RFID + jadwal minum obat melalui dashboard.
2. Dashboard **mengirim sync** ke ESP32 via MQTT (`carebox/pasien/sync`).
3. **Pasien** tap kartu RFID pada perangkat saat jadwal minum obat.
4. ESP32 **validasi jadwal** (window 2 menit sebelum s/d 5 menit sesudah).
5. Jika valid → **pintu terbuka** 5 detik, buzzer 1x, log dikirim.
6. Jika tidak valid → **akses ditolak**, buzzer 3x, log tetap dikirim.
7. Dashboard **menyimpan log** ke Firestore (`access_logs`) & membuat `therapy_records`.
8. **Alarm pengingat** berbunyi 4x berulang setiap 30 detik saat masuk window jadwal.

---

## 🌐 Live Demo

👉 **[Buka TB Care Box Dashboard](https://USERNAME.github.io/TB-Care-Box/)**

> Ganti `USERNAME` dengan username GitHub Anda.

### 🔑 Akun Demo
| Role | Email | Password |
|------|-------|----------|
| Admin | `admin@tbcare.local` | `admin123` |

> ⚠️ Akun demo hanya untuk testing. Buat akun sendiri di Firebase Console.

---

## 📊 Parameter yang Dimonitor

### Data Pasien

| Field | Type | Contoh | Keterangan |
|-------|------|--------|------------|
| `patient_id` | string | `PAT-001` | ID unik pasien |
| `name` | string | `Budi Santoso` | Nama lengkap |
| `rfid_uid` | string | `895CDEE6` | UID kartu RFID (uppercase) |
| `is_active` | boolean | `true` | Status aktif |

### Data Jadwal

| Field | Type | Contoh | Keterangan |
|-------|------|--------|------------|
| `patient_id` | string | `PAT-001` | Relasi ke pasien |
| `medication_name` | string | `Obat TB` | Nama obat |
| `medication_time` | string | `08:00` | Jam minum (HH:MM) |
| `early_minutes` | int | `2` | Window sebelum jam |
| `late_minutes` | int | `5` | Window sesudah jam |
| `is_active` | boolean | `true` | Status jadwal |

### Data Akses (Access Logs)

| Field | Type | Contoh |
|-------|------|--------|
| `event_id` | string | `TBBOX-001-1234-5678` |
| `device_id` | string | `TBBOX-001` |
| `patient_id` | string | `PAT-001` / `ADMIN` |
| `patient_name` | string | `Budi Santoso` / `Administrator` |
| `rfid_uid` | string | `895CDEE6` |
| `schedule_id` | string | `3WMzlH7guuq0l8cNcMaH` |
| `status` | string | `granted` / `denied` |
| `reason` | string | `valid_schedule` |
| `is_admin` | boolean | `false` |
| `role` | string | `patient` / `admin` |
| `notes` | string | `Akses berhasil - obat diambil` |
| `timestamp` | timestamp | `2026-12-09 08:00:00` |

### 🏷️ Status & Reason

| Status | Reason | Arti |
|--------|--------|------|
| `granted` | `valid_schedule` | Akses valid dalam window jadwal |
| `granted` | `admin_access` | Admin taruh obat (bebas akses) |
| `denied` | `unknown_card` | UID tidak terdaftar |
| `denied` | `inactive_patient` | Pasien nonaktif |
| `denied` | `outside_schedule` | Di luar window jadwal |
| `denied` | `invalid_time` | NTP belum sync |
| `denied` | `configuration_unavailable` | Data belum sync |

---

## 🎯 Fitur Dashboard

### ✅ Autentikasi & Role Management
- Login Firebase Auth (Email/Password)
- Role: **Admin** (full) / **Healthcare Staff** (terbatas)
- Protected routes
- Session persistence

### ✅ Dashboard Overview
- Statistik: total pasien, pasien aktif, jadwal aktif, akses hari ini
- Status perangkat realtime via MQTT
- Chart: akses harian & granted vs denied

### ✅ Manajemen Pasien
- CRUD pasien (Admin only)
- Validasi UID unik & Patient ID unik
- Filter aktif/nonaktif + search
- Sync ke perangkat via tombol

### ✅ Jadwal Terapi
- CRUD jadwal minum obat
- Visualisasi window akses
- Auto-sync setelah simpan
- Preview payload JSON

### ✅ Access Logs
- Riwayat akses lengkap (admin + pasien)
- Filter: status, role, reason, search
- Export CSV
- Realtime via MQTT → Firestore

### ✅ Therapy Records
- Rekaman aktivitas terapi
- Status: `taken` / `missed` / `late`
- Ringkasan completion rate
- Export CSV

### ✅ Device Monitoring
- Status online/offline
- WiFi RSSI, firmware version
- Servo state, config sync
- Tombol request status & sync config

### ✅ Notification Center
- Realtime dari MQTT
- Badge counter
- Mark as read / clear

### ✅ Responsive Design
- Mobile & Desktop friendly
- Light theme healthcare style
- Grid layout adaptif
- Icon Lucide + Chart.js

---

## 🏗️ System Architecture

```text
┌───────────────────────────────────────────────────────────────┐
│                      GITHUB PAGES                             │
│                 (https://user.github.io/TB-Care-Box)          │
│  ┌────────────────────────────────────────────────────────┐   │
│  │                   WEB DASHBOARD                        │   │
│  │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌───────────┐ │   │
│  │  │ Patients │ │Schedules │ │Access Log│ │  Devices  │ │   │
│  │  └──────────┘ └──────────┘ └──────────┘ └───────────┘ │   │
│  │  ┌────────────────────┐ ┌────────────────────────────┐ │   │
│  │  │  Firebase Auth     │ │  MQTT.js (WSS + Auth)      │ │   │
│  │  └────────────────────┘ └────────────────────────────┘ │   │
│  └────────────────────────────────────────────────────────┘   │
└───────────────────────────────────────────────────────────────┘
           │                                          │
           │ HTTPS + Auth                             │ WSS + Auth
           ▼                                          ▼
┌─────────────────────────┐              ┌────────────────────────┐
│  FIREBASE (GCP)         │              │  EMQX CLOUD            │
│  ┌───────────────────┐  │              │  ┌──────────────────┐  │
│  │ Authentication    │  │              │  │ TLS 8883 (ESP32) │  │
│  │ Cloud Firestore   │  │              │  │ WSS 8084 (Web)   │  │
│  └───────────────────┘  │              │  └──────────────────┘  │
└─────────────────────────┘              └────────────────────────┘
                                                    │
                                                    │ MQTT over TLS
                                                    ▼
┌────────────────────────────────────────────────────────────────┐
│                            ESP32                               │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  RC522 RFID  │  LCD I2C  │  Servo SG90  │  Buzzer      │   │
│  └─────────────────────────────────────────────────────────┘   │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │  WiFiManager  │  NTP Sync  │  MQTT Client  │  LED       │   │
│  └─────────────────────────────────────────────────────────┘   │
└────────────────────────────────────────────────────────────────┘
```

### Data Flow

```mermaid
sequenceDiagram
    participant A as Admin (Dashboard)
    participant F as Firestore
    participant M as EMQX Broker
    participant E as ESP32
    participant P as Pasien (RFID)

    A->>F: Simpan pasien + jadwal
    A->>M: Publish carebox/pasien/sync
    M->>E: Sync pasien + jadwal
    E->>E: Cache di RAM
    
    P->>E: Tap kartu RFID
    E->>E: Validasi window jadwal
    alt Valid (within window)
        E->>M: Publish access (granted)
        E->>E: Buka pintu + buzzer 1x
    else Tidak valid
        E->>M: Publish denied
        E->>E: Buzzer 3x
    end
    M->>A: Event access/denied
    A->>F: Simpan access_logs
    A->>F: Buat therapy_records (kalau granted)
```

---

## 📁 Project Structure

```text
tb-care-box/
├── 📄 index.html                    # Dashboard shell
├── 📄 login.html                    # Login page
├── 📄 404.html                      # Custom 404
├── 📄 README.md                     # Dokumentasi
├── 📄 firestore.rules               # Security rules
├── 📄 .gitignore
│
├── 📁 assets/
│   ├── 📁 css/
│   │   ├── main.css                 # Design system
│   │   ├── dashboard.css            # Layout
│   │   └── responsive.css           # Mobile
│   ├── 📁 js/
│   │   ├── config.js                # Config (Firebase + MQTT)
│   │   ├── firebase.js              # Firebase init
│   │   ├── auth.js                  # Login + role guard
│   │   ├── firestore.js             # CRUD helpers
│   │   ├── mqtt.js                  # MQTT client + persist
│   │   ├── router.js                # Hash router
│   │   ├── ui.js                    # Toast, modal, helpers
│   │   ├── main.js                  # Bootstrap
│   │   ├── 📁 pages/
│   │   │   ├── dashboard.js
│   │   │   ├── patients.js
│   │   │   ├── schedules.js
│   │   │   ├── access-logs.js
│   │   │   ├── therapy-records.js
│   │   │   ├── devices.js
│   │   │   └── settings.js
│   │   └── 📁 components/
│   │       └── notifications.js
│   └── 📁 img/
│       └── logo.svg
│
├── 📁 esp32/
│   └── 📄 tbcare.ino                # Firmware ESP32
│
└── 📁 docs/
    ├── FIREBASE_SETUP.md
    ├── MQTT_TOPICS.md
    └── TROUBLESHOOTING.md
```

---

## ⚙️ Installation

### 1. Clone Repository

```bash
git clone https://github.com/USERNAME/TB-Care-Box.git
cd TB-Care-Box
```

### 2. Deploy ke GitHub Pages

**Option A: Auto Deploy**

1. Upload semua file ke repository GitHub
2. Buka **Settings** → **Pages**
3. Pilih **Source**: `Deploy from a branch` → `main` → `/ (root)`
4. Simpan
5. Tunggu 1–2 menit
6. Akses: `https://USERNAME.github.io/TB-Care-Box/`

**Option B: Local Development**

```bash
# Python
python -m http.server 8080

# Node.js
npx http-server . -p 8080

# PHP
php -S localhost:8080
```

> ⚠️ **Jangan buka `index.html` via `file://`** — ES Modules butuh HTTP server.

### 3. ESP32 Setup

1. Install library via Arduino IDE → **Manage Libraries**:
   - `MFRC522` (GithubCommunity)
   - `LiquidCrystal I2C` (Frank de Brabander)
   - `ESP32Servo` (Kevin Harrington)
   - `PubSubClient` (Nick O'Leary)
   - `ArduinoJson` (Benoit Blanchon) — v6.x
   - `WiFiManager` (tzapu)
2. Buka `esp32/tbcare.ino`
3. Isi:
   - `MQTT_SERVER` (EMQX cluster URL)
   - `MQTT_USER` / `MQTT_PASS` (dari EMQX Console)
   - `ROOT_CA[]` (CA cert dari EMQX)
   - `ADMIN_UIDS[]` (UID admin untuk taruh obat)
4. Upload ke **ESP32 Dev Module**
5. Boot pertama → AP `TBCareBox-Setup` (pass: `tbcare123`)
6. Connect → buka `http://192.168.4.1` → setup WiFi

---

## 🚀 Usage

### Login

1. Buka `https://USERNAME.github.io/TB-Care-Box/login.html`
2. Email + password (dibuat di Firebase Console)
3. Klik **Masuk**

### Setup Awal

1. **Firebase Console** → Authentication → **Add user** (email + password)
2. Copy UID → Firestore → collection `users` → document ID = UID
3. Isi fields: `name`, `email`, `role: "admin"`, `is_active: true`
4. Login ke dashboard

### Menambah Pasien

1. Menu **Pasien** → **Tambah Pasien**
2. Isi Patient ID, Nama, RFID UID (dari kartu), Status
3. Simpan → auto-sync ke ESP32

### Menambah Jadwal

1. Menu **Jadwal** → **Tambah Jadwal**
2. Pilih pasien, isi nama obat, jam minum
3. Window: 2 menit sebelum, 5 menit sesudah
4. Simpan → auto-sync

### Test Tap Kartu

1. Tunggu sampai masuk window jadwal
2. Tap kartu RFID ke RC522
3. Pintu buka 5 detik, buzzer 1x
4. Log muncul di **Access Logs** & **Therapy Records**

### Connection Status

| Status | Warna | Arti |
|--------|-------|------|
| MQTT terhubung | 🟢 | Web ↔ EMQX OK |
| MQTT offline | 🔴 | Web ↔ EMQX putus |
| ESP32 online | 🟢 | Perangkat aktif (heartbeat) |
| ESP32 offline | 🔴 | Tidak ada heartbeat > 90 detik |

---

## 📦 Dependencies

### Frontend (CDN)

| Library | Version | Purpose |
|---------|---------|---------|
| [Chart.js](https://www.chartjs.org/) | 4.4.0 | Grafik dashboard |
| [MQTT.js](https://github.com/mqttjs/MQTT.js) | 5.3.0 | MQTT over WebSocket |
| [Firebase SDK](https://firebase.google.com/) | 10.7.1 | Auth + Firestore |
| [Lucide Icons](https://lucide.dev/) | latest | Ikon UI |
| [Google Fonts](https://fonts.google.com/) | - | Inter, Plus Jakarta Sans |

### ESP32 (Arduino)

| Library | Purpose |
|---------|---------|
| `WiFiManager` | WiFi setup via captive portal |
| `PubSubClient` | MQTT communication |
| `ArduinoJson` | JSON serialize/deserialize |
| `MFRC522` | RFID RC522 |
| `LiquidCrystal_I2C` | LCD 16x2 |
| `ESP32Servo` | Servo SG90 |
| `WiFiClientSecure` | TLS 8883 |

---

## 🔧 Configuration

### Firebase Config

Edit `assets/js/config.js`:

```javascript
export const firebaseConfig = {
  apiKey:            "AIza...",
  authDomain:        "care-box-1684a.firebaseapp.com",
  projectId:         "care-box-1684a",
  storageBucket:     "care-box-1684a.firebasestorage.app",
  messagingSenderId: "733132708922",
  appId:             "1:733132708922:web:08fa...",
};
```

### MQTT Config (Web)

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

### ESP32 Config

```cpp
const char* MQTT_SERVER = "r1166a60.aka.eu-central-1.emqxsl.com";
const uint16_t MQTT_PORT = 8883;
const char* MQTT_USER    = "esp32_box";
const char* MQTT_PASS    = "tbcare123";

// Admin UID (bebas akses, untuk taruh obat)
const char* ADMIN_UIDS[] = { "590F033A" };
```

### Window Akses

```cpp
#define UNLOCK_EARLY_MS  (2UL * 60UL * 1000UL)   // 2 menit sebelum
#define UNLOCK_LATE_MS   (5UL * 60UL * 1000UL)   // 5 menit sesudah
```

---

## 🔌 Hardware Wiring

### ESP32 → RC522

| ESP32 | RC522 |
|-------|-------|
| GPIO 5 (SS) | SDA |
| GPIO 23 (MOSI) | MOSI |
| GPIO 19 (MISO) | MISO |
| GPIO 18 (SCK) | SCK |
| GPIO 4 (RST) | RST |
| 3.3V | 3.3V |
| GND | GND |

### ESP32 → LCD I2C

| ESP32 | LCD |
|-------|-----|
| GPIO 21 (SDA) | SDA |
| GPIO 22 (SCL) | SCL |
| 5V/VIN | VCC |
| GND | GND |

### ESP32 → Servo SG90

| ESP32 | Servo |
|-------|-------|
| GPIO 13 | Signal (orange) |
| 5V/VIN | VCC (red) |
| GND | GND (brown) |

> ⚠️ Servo SG90 sebaiknya pakai power supply eksternal 5V (bukan dari ESP32) untuk menghindari brownout. Tambahkan kapasitor 100–470µF di VCC servo.

### ESP32 → Buzzer Active

| ESP32 | Buzzer |
|-------|--------|
| GPIO 14 | Positive |
| GND | Negative |

### ESP32 → Tombol BOOT

| ESP32 | Tombol |
|-------|--------|
| GPIO 0 | Tombol (ke GND) |

---

## 🔐 Firebase Setup

### 1. Buat Project

1. Buka [console.firebase.google.com](https://console.firebase.google.com)
2. **Add project** → nama `tb-care-box`
3. Aktifkan Google Analytics (opsional)

### 2. Authentication

1. Menu **Authentication** → **Get Started**
2. Enable **Email/Password**
3. Tab **Users** → **Add user**
4. Email: `admin@tbcare.local`, Password: `admin123`
5. **Copy UID**

### 3. Firestore

1. Menu **Firestore Database** → **Create database**
2. Region: `asia-southeast2` (Jakarta)
3. Mode: **Production mode**
4. Collection `users` → **Add document** dengan ID = UID
5. Fields:
   ```
   name:      "Administrator"
   email:     "admin@tbcare.local"
   role:      "admin"
   is_active: true
   created_at: <timestamp>
   ```

### 4. Authorized Domains

1. Authentication → Settings → **Authorized domains**
2. Tambahkan `USERNAME.github.io`
3. Tambahkan `localhost` (untuk dev)

### 5. Security Rules

Copy dari `firestore.rules` ke Firebase Console → Firestore → **Rules** → **Publish**.

---

## 📡 MQTT Topics

Semua topic dengan prefix `carebox/pasien/`:

| Topic | Arah | Payload |
|-------|------|---------|
| `carebox/pasien/status` | ESP → Web | Heartbeat device |
| `carebox/pasien/request` | Web → ESP | `{action: "scan_rfid"}` / `{}` |
| `carebox/pasien/sync` | Web → ESP | `{patients:[], schedules:[]}` |
| `carebox/pasien/access` | ESP → Web | Log granted |
| `carebox/pasien/denied` | ESP → Web | Log denied |
| `carebox/pasien/scan_result` | ESP → Web | `{uid, device, ts}` |

### Contoh Payload Sync

```json
{
  "patients": [
    { "uid": "895CDEE6", "name": "Pasien", "patientId": "PAT-002", "active": true }
  ],
  "schedules": [
    {
      "schedule_id": "3WMzlH7guuq0l8cNcMaH",
      "patientId": "PAT-002",
      "startUnix": 1796852460,
      "endUnix": 1796852820,
      "medicine": "Obat Batuk"
    }
  ]
}
```

### Contoh Payload Access

```json
{
  "event_id":     "TBBOX-001-1234-5678",
  "device_id":    "TBBOX-001",
  "patient_id":   "PAT-002",
  "patient_name": "Pasien",
  "rfid_uid":     "895CDEE6",
  "schedule_id":  "3WMzlH7guuq0l8cNcMaH",
  "status":       "granted",
  "reason":       "valid_schedule",
  "is_admin":     false,
  "role":         "patient",
  "notes":        "Akses berhasil - obat diambil",
  "ts":           1796852500
}
```

---

## 🐞 Troubleshooting

### Dashboard Tidak Connect

| Masalah | Solusi |
|---------|--------|
| MQTT offline | Cek koneksi internet |
| `Not authorized` | Cek `username`/`password` di `config.js` = ESP32 |
| WebSocket error | Pastikan pakai `wss://` port `8084` |
| `auth/unauthorized-domain` | Tambah `USERNAME.github.io` di Firebase Auth |

### ESP32 Tidak Connect

| Masalah | Solusi |
|---------|--------|
| `rc=-2` | CA Certificate salah/terpotong |
| `rc=-5` | Username/password salah |
| `rc=-4` | Timeout → cek jaringan |
| WiFi tidak connect | Tahan BOOT 5s → reset WiFi |

### Sync Tidak Sampai

| Masalah | Solusi |
|---------|--------|
| `[SYNC] Patients: 0` | Payload kosong → cek Preview Payload |
| Dashboard tidak publish | Cek MQTT status pojok kanan atas |
| Payload > 4KB | Kurangi pasien/jadwal (buffer limit) |

### Therapy Records Kosong

| Masalah | Solusi |
|---------|--------|
| Tap di luar window | Tap saat window (2m sebelum – 5m sesudah) |
| `schedule_id` kosong | Update `patients.js` & `schedules.js` kirim `schedule_id` |
| Status `denied` | Normal — therapy record hanya dibuat saat granted |
| Rules menolak | Deploy `firestore.rules` |

### LCD Blank

| Masalah | Solusi |
|---------|--------|
| Alamat I2C salah | Coba `0x3F` (ganti `0x27`) |
| Kabel SDA/SCL tertukar | Cek wiring |
| Backlight off | Cek potensiometer di modul I2C |

### Debug Mode

```javascript
// Buka Console Browser (F12)
console.log(tbcare.state);          // state global
console.log(tbcare.client);         // MQTT client
console.log(tbcare.state.logs);     // access logs di memory
```

---

## 🤝 Contributing

Kontribusi sangat diterima!

### Cara Berkontribusi

1. **Fork** repository ini
2. **Create** feature branch (`git checkout -b feature/NewFeature`)
3. **Commit** changes (`git commit -m 'Add NewFeature'`)
4. **Push** to branch (`git push origin feature/NewFeature`)
5. **Open** Pull Request

### Area Pengembangan

- [ ] RFID registration via dashboard (scan langsung dari web)
- [ ] Cloud Function MQTT → Firestore (tanpa perlu dashboard buka)
- [ ] Multi-device support (TBBOX-001, TBBOX-002, ...)
- [ ] Notifikasi push ke Telegram/WhatsApp
- [ ] Export PDF laporan kepatuhan pasien
- [ ] Grafik tren kepatuhan 30 hari terakhir
- [ ] Dark mode toggle
- [ ] Offline mode (service worker + cache)

---

## 📄 License

MIT License © 2026

```text
MIT License

Copyright (c) 2026 TB Care Box

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

---

<div align="center">

**💊 TB Care Box**  
**Smart Medicine Box • ESP32 • RFID • MQTT • Firebase • GitHub Pages**

⭐ **Star this repo if you like it!**

<p><a href="#top">⬆ Kembali ke Atas</a></p>

</div>
```

---

## 📌 Catatan

### Yang perlu Anda sesuaikan sebelum commit:

| Placeholder | Ganti dengan |
|-------------|--------------|
| `USERNAME` | Username GitHub Anda |
| `admin@tbcare.local` | Email admin asli (kalau mau) |
| `assets/img/dashboard-preview.png` | Screenshot dashboard Anda (upload ke folder `assets/img/`) |
| URL Live Demo | URL GitHub Pages Anda |
| EMQX cluster URL | URL cluster EMQX Anda (kalau beda) |

### Struktur tambahan yang disarankan:

```
tb-care-box/
├── assets/img/
│   ├── logo.svg
│   ├── dashboard-preview.png       ← screenshot dashboard
│   └── device-photo.jpg            ← foto perangkat fisik (opsional)
└── docs/
    ├── FIREBASE_SETUP.md           ← langkah detail
    ├── MQTT_TOPICS.md              ← daftar topik + payload
    ├── HARDWARE.md                 ← wiring diagram
    └── TROUBLESHOOTING.md          ← error umum
```
