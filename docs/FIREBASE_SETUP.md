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
