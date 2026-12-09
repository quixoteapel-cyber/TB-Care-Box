# 🔐 Firebase Setup — TB Care Box

Panduan lengkap setup Firebase untuk TB Care Box dari nol sampai siap pakai.

---

## 📑 Daftar Isi
- [Prasyarat](#-prasyarat)
- [Langkah 1: Buat Project Firebase](#-langkah-1-buat-project-firebase)
- [Langkah 2: Aktifkan Authentication](#-langkah-2-aktifkan-authentication)
- [Langkah 3: Setup Firestore Database](#-langkah-3-setup-firestore-database)
- [Langkah 4: Buat Akun Admin](#-langkah-4-buat-akun-admin)
- [Langkah 5: Buat Dokumen User](#-langkah-5-buat-dokumen-user)
- [Langkah 6: Daftarkan Web App](#-langkah-6-daftarkan-web-app)
- [Langkah 7: Authorize Domain](#-langkah-7-authorize-domain)
- [Langkah 8: Deploy Security Rules](#-langkah-8-deploy-security-rules)
- [Langkah 9: Update config.js](#-langkah-9-update-configjs)
- [Langkah 10: Testing Login](#-langkah-10-testing-login)
- [Struktur Collection](#-struktur-collection)
- [Troubleshooting](#-troubleshooting)

---

## 📋 Prasyarat

- Akun Google (Gmail)
- Akses ke [Firebase Console](https://console.firebase.google.com)
- Browser modern (Chrome/Edge/Firefox)
- Repository TB Care Box sudah di-clone

---

## 🚀 Langkah 1: Buat Project Firebase

### 1.1 Buka Firebase Console

Kunjungi [console.firebase.google.com](https://console.firebase.google.com)

### 1.2 Buat Project Baru

1. Klik **"Add project"** atau **"Create a project"**
2. Isi nama project: `tb-care-box` (atau bebas)
3. Klik **Continue**
4. **Google Analytics**: pilih **Enable** atau **Disable** (untuk demo tidak perlu)
5. Klik **Create project**
6. Tunggu ~30 detik sampai project siap
7. Klik **Continue**

### 1.3 Catat Project ID

Setelah project dibuat, catat **Project ID** (contoh: `care-box-1684a`). Ini akan dipakai di `config.js`.

---

## 🔑 Langkah 2: Aktifkan Authentication

### 2.1 Buka Menu Authentication

Di sidebar kiri Firebase Console:

1. Klik **Authentication**
2. Klik **Get started**

### 2.2 Enable Email/Password

1. Tab **Sign-in method**
2. Cari **Email/Password** → klik
3. Toggle **Enable** = ON
4. **Email link (passwordless sign-in)** → biarkan OFF
5. Klik **Save**

### 2.3 Cek Provider Aktif

Sekarang harus muncul:

| Provider | Status |
|----------|--------|
| Email/Password | ✅ Enabled |

---

## 🗄️ Langkah 3: Setup Firestore Database

### 3.1 Buat Database

1. Sidebar kiri → **Firestore Database**
2. Klik **Create database**
3. **Location**: pilih `asia-southeast2` (Jakarta)
   - ⚠️ **Tidak bisa diubah setelah dibuat!**
4. **Security rules**: pilih **Production mode**
5. Klik **Create**

Tunggu ~1 menit sampai database siap.

### 3.2 Struktur Collection

Setelah database aktif, Anda akan membuat collection manual:

| Collection | Fungsi |
|------------|--------|
| `users` | Data user (admin/staff) |
| `patients` | Data pasien |
| `schedules` | Jadwal minum obat |
| `access_logs` | Riwayat akses RFID |
| `therapy_records` | Rekaman aktivitas terapi |
| `devices` | Data perangkat ESP32 |

> **Catatan:** Collection `patients`, `schedules`, dll. akan dibuat otomatis saat dashboard menyimpan data pertama kali. Yang wajib dibuat manual hanya `users`.

---

## 👤 Langkah 4: Buat Akun Admin

### 4.1 Buat User di Authentication

1. Sidebar → **Authentication** → tab **Users**
2. Klik **Add user**
3. Isi:
   - **Email**: `admin@tbcare.local` (atau email asli Anda)
   - **Password**: `admin123` (minimal 6 karakter)
4. Klik **Add user**

### 4.2 Copy UID

Setelah user dibuat, akan muncul di tabel dengan kolom:

| UID | Email | Provider | Created |
|-----|-------|----------|---------|
| `Xk7aB9cD2e...` | `admin@tbcare.local` | password | ... |

**Copy UID** dengan klik ikon copy di kolom UID. Simpan di notepad.

> ⚠️ **UID ini WAJIB sama persis** dengan Document ID di Firestore nanti.

---

## 📝 Langkah 5: Buat Dokumen User

### 5.1 Buka Firestore

Sidebar → **Firestore Database** → tab **Data**

### 5.2 Buat Collection `users`

1. Klik **Start collection**
2. **Collection ID**: `users`
3. Klik **Next**

### 5.3 Buat Document

1. **Document ID**: paste **UID** dari Langkah 4
   - Contoh: `Xk7aB9cD2eFgHiJkLmNoPqRsT3u4`
2. Klik **Next**

### 5.4 Tambahkan Fields

Klik **Add field** untuk setiap baris:

| Field | Type | Value |
|-------|------|-------|
| `name` | string | `Administrator` |
| `email` | string | `admin@tbcare.local` |
| `role` | string | `admin` |
| `is_active` | boolean | `true` |
| `created_at` | timestamp | (klik jam → **Set to current time**) |

### 5.5 Save

Klik **Save** → dokumen user muncul di collection `users`.

### 5.6 Verifikasi

Klik dokumen yang baru dibuat, pastikan:

- **Document ID** = UID dari Authentication ✅
- Field `role` = `admin` ✅
- Field `is_active` = `true` ✅

---

## 🌐 Langkah 6: Daftarkan Web App

### 6.1 Project Settings

1. Klik ⚙️ ikon gear di kiri atas → **Project settings**
2. Scroll ke bawah → **Your apps**
3. Klik ikon **</>** (Web)

### 6.2 Register App

1. **App nickname**: `TB Care Box Web`
2. **Firebase Hosting**: ❌ tidak perlu
3. Klik **Register app**

### 6.3 Copy Config

Akan muncul object `firebaseConfig`:

```javascript
const firebaseConfig = {
  apiKey: "AIzaSy...",
  authDomain: "care-box-1684a.firebaseapp.com",
  projectId: "care-box-1684a",
  storageBucket: "care-box-1684a.firebasestorage.app",
  messagingSenderId: "733132708922",
  appId: "1:733132708922:web:08fa80960caf24e0bde903",
  measurementId: "G-W4FXW33WX"
};
```

**Copy semua** → simpan untuk Langkah 9.

Klik **Continue to console**.

---

## 🔓 Langkah 7: Authorize Domain

### 7.1 Buka Authorized Domains

1. Sidebar → **Authentication** → tab **Settings**
2. Scroll ke **Authorized domains**

### 7.2 Tambahkan Domain

Default biasanya sudah ada:

- `localhost`
- `care-box-1684a.firebaseapp.com`

Klik **Add domain** dan tambahkan:

| Domain | Fungsi |
|--------|--------|
| `USERNAME.github.io` | GitHub Pages (ganti USERNAME) |

Contoh: `johndoe.github.io`

Klik **Add**.

> ⚠️ **Tanpa ini, login dari GitHub Pages akan error `auth/unauthorized-domain`.**

---

## 🔒 Langkah 8: Deploy Security Rules

### 8.1 Buka Rules

Sidebar → **Firestore Database** → tab **Rules**

### 8.2 Paste Rules

Copy seluruh isi `firestore.rules` dari repository, paste ke editor.

Atau gunakan versi ringkas ini:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    function isSignedIn() { return request.auth != null; }
    function userDoc() {
      return get(/databases/$(database)/documents/users/$(request.auth.uid)).data;
    }
    function isActive() { return isSignedIn() && userDoc().is_active == true; }
    function isAdmin()  { return isActive() && userDoc().role == 'admin'; }
    function isStaff()  { return isActive() && (userDoc().role == 'admin' || userDoc().role == 'staff'); }

    match /users/{uid} {
      allow read:   if isSignedIn() && (request.auth.uid == uid || isAdmin());
      allow create: if isAdmin();
      allow update: if isAdmin() || request.auth.uid == uid;
      allow delete: if isAdmin();
    }

    match /patients/{id} {
      allow read:   if isStaff();
      allow create: if isAdmin();
      allow update: if isAdmin();
      allow delete: if isAdmin();
    }

    match /schedules/{id} {
      allow read:   if isStaff();
      allow create: if isStaff();
      allow update: if isStaff();
      allow delete: if isAdmin();
    }

    match /access_logs/{id} {
      allow read:   if isStaff();
      allow create: if isStaff();
      allow update, delete: if isAdmin();
    }

    match /therapy_records/{id} {
      allow read:   if isStaff();
      allow create: if isStaff();
      allow update: if isStaff();
      allow delete: if isAdmin();
    }

    match /devices/{id} {
      allow read:   if isStaff();
      allow write:  if isAdmin();
    }
  }
}
```

### 8.3 Publish

Klik **Publish**. Tunggu 1–2 menit sampai rules aktif.

Verifikasi: di atas editor harus muncul badge **"Published"** dengan timestamp terbaru.

---

## ⚙️ Langkah 9: Update `config.js`

### 9.1 Buka File

Edit `assets/js/config.js` di repository:

```javascript
export const firebaseConfig = {
  apiKey:            "AIzaSy...",           // dari Langkah 6
  authDomain:        "care-box-1684a.firebaseapp.com",
  projectId:         "care-box-1684a",
  storageBucket:     "care-box-1684a.firebasestorage.app",
  messagingSenderId: "733132708922",
  appId:             "1:733132708922:web:08fa80960caf24e0bde903",
  measurementId:     "G-W4FXW33WX"
};
```

### 9.2 Commit & Push

```bash
git add assets/js/config.js
git commit -m "Update Firebase config"
git push origin main
```

---

## 🧪 Langkah 10: Testing Login

### 10.1 Buka Login Page

```
https://USERNAME.github.io/TB-Care-Box/login.html
```

### 10.2 Login

- **Email**: `admin@tbcare.local`
- **Password**: `admin123`

### 10.3 Cek Console

Buka DevTools (F12) → Console:

```
[firebase] initialized: care-box-1684a
[main] user valid: admin@tbcare.local admin
```

Kalau muncul → **berhasil masuk dashboard** ✅

### 10.4 Kalau Gagal

| Error | Penyebab | Fix |
|-------|----------|-----|
| `auth/invalid-api-key` | Config salah | Cek `firebaseConfig` |
| `auth/unauthorized-domain` | Domain belum authorized | Langkah 7 |
| `auth/invalid-credential` | Email/password salah | Cek di Auth → Users |
| `Akses Ditolak` | Dokumen `users/{uid}` tidak ada | Langkah 5 |
| `Missing or insufficient permissions` | Rules menolak | Langkah 8 |
| `no_doc` | UID tidak sama | Cek UID di Auth = Document ID |

---

## 📊 Struktur Collection

### `users/{uid}`

```json
{
  "name": "Administrator",
  "email": "admin@tbcare.local",
  "role": "admin",
  "is_active": true,
  "created_at": "Timestamp"
}
```

### `patients/{autoId}`

```json
{
  "patient_id": "PAT-001",
  "name": "Budi Santoso",
  "rfid_uid": "895CDEE6",
  "is_active": true,
  "created_at": "Timestamp",
  "updated_at": "Timestamp"
}
```

### `schedules/{autoId}`

```json
{
  "patient_id": "PAT-001",
  "medication_name": "Obat TB",
  "dosage": "Sesuai resep",
  "medication_time": "08:00",
  "early_minutes": 2,
  "late_minutes": 5,
  "repeat_daily": true,
  "is_active": true,
  "timezone": "Asia/Jakarta",
  "created_at": "Timestamp",
  "updated_at": "Timestamp"
}
```

### `access_logs/{event_id}`

```json
{
  "event_id": "TBBOX-001-1234-5678",
  "device_id": "TBBOX-001",
  "patient_id": "PAT-001",
  "patient_name": "Budi Santoso",
  "rfid_uid": "895CDEE6",
  "schedule_id": "3WMzlH7guuq0l8cNcMaH",
  "status": "granted",
  "reason": "valid_schedule",
  "is_admin": false,
  "role": "patient",
  "notes": "Akses berhasil - obat diambil",
  "timestamp": "Timestamp"
}
```

### `therapy_records/{record_id}`

```json
{
  "record_id": "PAT-001_3WMzlH7guuq0l8cNcMaH_2026-12-09",
  "patient_id": "PAT-001",
  "schedule_id": "3WMzlH7guuq0l8cNcMaH",
  "scheduled_date": "2026-12-09",
  "scheduled_time": "08:00",
  "status": "taken",
  "recorded_at": "Timestamp",
  "notes": "Akses berhasil tercatat - obat diambil"
}
```

### `devices/{device_id}`

```json
{
  "device_id": "TBBOX-001",
  "device_name": "TB Care Box 001",
  "online": true,
  "last_seen": "Timestamp",
  "wifi_rssi": -55,
  "firmware_version": "1.0.0",
  "servo_state": "locked",
  "config_sync": "synced"
}
```

---

## 🐞 Troubleshooting

### Error: `Missing or insufficient permissions`

**Penyebab:** Rules menolak operasi.

**Fix:**
1. Buka Firestore → Rules
2. Pastikan sudah **Publish**
3. Cek apakah `users/{uid}` sudah ada dengan `role: "admin"`

### Error: `auth/unauthorized-domain`

**Penyebab:** Domain belum di-whitelist.

**Fix:** Authentication → Settings → Authorized domains → Add `USERNAME.github.io`

### Error: `no_doc`

**Penyebab:** Dokumen `users/{uid}` tidak ditemukan.

**Fix:**
1. Cek UID di Authentication → Users
2. Cek Document ID di Firestore → users
3. Harus **sama persis** (case-sensitive, tanpa spasi)

### Login berhasil tapi stuck loading

**Penyebab:** `watchAuth` mendeteksi `is_active: false` atau `role` kosong.

**Fix:** Edit dokumen `users/{uid}` → set `is_active: true` dan `role: "admin"`.

### Collection `therapy_records` kosong

**Penyebab:**
1. Tap kartu di luar window jadwal (status `denied`)
2. `schedule_id` tidak terkirim di payload sync
3. Rules menolak create

**Fix:**
1. Tap dalam window (2m sebelum – 5m sesudah)
2. Cek Preview Payload di dashboard → harus ada `schedule_id`
3. Deploy rules yang allow create `therapy_records`

---

## 📚 Referensi

- [Firebase Documentation](https://firebase.google.com/docs)
- [Firestore Security Rules](https://firebase.google.com/docs/firestore/security/get-started)
- [Firebase Auth Error Codes](https://firebase.google.com/docs/auth/admin/errors)

---

<div align="center">

**🔐 Firebase Setup Complete!**

Setelah setup selesai, lanjut ke [MQTT_TOPICS.md](MQTT_TOPICS.md) untuk konfigurasi broker.

</div>
```

---

## 📄 2. `docs/MQTT_TOPICS.md`

```markdown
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
