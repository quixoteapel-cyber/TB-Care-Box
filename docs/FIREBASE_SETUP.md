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
