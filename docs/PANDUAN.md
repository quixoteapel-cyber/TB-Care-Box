# 📘 Panduan Praktis Penggunaan TB Care Box

**Untuk Perawat, Pasien, dan Keluarga (PMO)**

Dokumen ini menjelaskan cara menggunakan alat **TB Care Box** dalam bahasa yang mudah dipahami, tanpa istilah teknis yang rumit. Dilengkapi dengan diagram alur untuk memudahkan pemahaman.

---

## 📑 Daftar Isi
- [1. Apa itu TB Care Box?](#1-apa-itu-tb-care-box)
- [2. Diagram Sistem Keseluruhan](#2-diagram-sistem-keseluruhan)
- [3. Kamus Istilah Kecil](#3-kamus-istilah-kecil)
- [4. Perbandingan: Cara Biasa vs Dengan TB Care Box](#4-perbandingan-cara-biasa-vs-dengan-tb-care-box)
- [5. Peran Masing-Masing Pengguna](#5-peran-masing-masing-pengguna)
- [6. Alur Penggunaan Pasien (Mindmap)](#6-alur-penggunaan-pasien-mindmap)
- [7. Alur Pengambilan Obat (Sequence)](#7-alur-pengambilan-obat-sequence)
- [8. Alur Kerja Perawat](#8-alur-kerja-perawat)
- [9. Alur Kerja Admin (Stok Ulang Obat)](#9-alur-kerja-admin-stok-ulang-obat)
- [10. Siklus Harian Alat (Flowchart)](#10-siklus-harian-alat-flowchart)
- [11. Protokol Keselamatan Pasien](#11-protokol-keselamatan-pasien)
- [12. Alur Troubleshooting](#12-alur-troubleshooting)
- [13. Arti Bunyi dan Tampilan Layar](#13-arti-bunyi-dan-tampilan-layar)
- [14. Pertanyaan yang Sering Diajukan](#14-pertanyaan-yang-sering-diajukan)

---

## 1. Apa itu TB Care Box?

> **TB Care Box adalah kotak obat pintar yang akan berbunyi saat waktunya minum obat. Kotak ini hanya bisa dibuka dengan kartu milik pasien, dan setiap kali dibuka, perawat bisa melihatnya dari HP atau laptop melalui halaman web (Dashboard).**

Alat ini adalah **asisten digital** untuk pasien Tuberkulosis (TB) agar tidak lupa minum obat selama 6 bulan pengobatan.

---

## 2. Diagram Sistem Keseluruhan

Bagaimana alat, internet, dan Dashboard saling terhubung.

```mermaid
graph TB
    subgraph "Di Rumah Pasien"
        A[Kartu RFID Pasien] -->|Tempel| B(TB Care Box)
        B -->|Buka Pintu| C[Obat diambil]
        B -->|Kirim Data| D{Internet / WiFi}
    end
    
    subgraph "Di Server Internet"
        D -->|Data Masuk| E[Server Pusat / Firebase]
        E -->|Data Tersimpan| F[(Database Cloud)]
    end
    
    subgraph "Di Puskesmas / Rumah Sakit"
        F -->|Buka Web| G[Perawat / Dashboard]
        G -->|Cek Status| H((Pemantauan Pasien))
    end
    
    style B fill:#0D9488,color:#fff
    style G fill:#3B82F6,color:#fff
    style H fill:#10B981,color:#fff
```

---

## 3. Kamus Istilah Kecil

| Istilah | Arti Sederhana |
|---------|----------------|
| **Kartu RFID** | Kartu tempel (seperti e-money) yang menjadi "kunci" kotak obat. |
| **Dashboard** | Halaman web yang dibuka perawat di HP/laptop untuk memantau pasien. |
| **Taken** | Obat sudah **diambil** dari kotak (pintu berhasil dibuka). |
| **Missed** | Jadwal obat **terlewat** (pintu tidak dibuka sampai waktunya habis). |
| **Alarm / Buzzer** | Bunyi "bip-bip" dari kotak sebagai pengingat. |
| **Sync** | Proses mengirim data dari Dashboard ke kotak obat. |
| **PMO** | *Pengawas Minum Obat* — biasanya anggota keluarga yang membantu pasien. |

---

## 4. Perbandingan: Cara Biasa vs Dengan TB Care Box

| Aspek | Cara Biasa (Tanpa Alat) | Dengan TB Care Box |
|-------|-------------------------|---------------------|
| **Pengingat minum obat** | Bergantung pada ingatan pasien dan catatan PMO. | Kotak berbunyi otomatis sesuai jadwal. |
| **Kepatuhan pasien** | Sering lupa, sering terlewat. | Lebih terkontrol karena ada alarm dan kunci. |
| **Pemantauan oleh perawat** | Hanya dari laporan lisan pasien/PMO setiap bulan. | Perawat bisa melihat log harian dari Dashboard. |
| **Bukti obat diambil** | Tidak ada catatan pasti. | Tercatat otomatis (Taken/Missed) beserta jamnya. |
| **Resiko obat salah ambil** | Bisa terjadi. | Kotak hanya terbuka oleh kartu pasien itu sendiri. |

---

## 5. Peran Masing-Masing Pengguna

```mermaid
graph LR
    subgraph "Peran Perawat"
        A1[Daftarkan Pasien] --> A2[Atur Jadwal Obat]
        A2 --> A3[Isi Stok Obat]
        A3 --> A4[Pantau Kepatuhan]
    end
    
    subgraph "Peran Pasien"
        B1[Tempel Kartu saat Alarm] --> B2[Ambil Obat]
        B2 --> B3[Tutup Kotak]
    end
    
    subgraph "Peran Keluarga / PMO"
        C1[Ingatkan Pasien] --> C2[Pastikan Listrik Menyala]
        C2 --> C3[Lapor jika Error]
    end
```

---

## 6. Alur Penggunaan Pasien (Mindmap)

Gambaran cepat apa yang dilakukan pasien sehari-hari.

```mermaid
mindmap
  root((Pasien TB Care Box))
    Pagi Hari
      Alarm Berbunyi
      Tempel Kartu
      Ambil Obat
      Kotak Terkunci Lagi
    Siang Hari
      Tidak Ada Alarm
      Kotak Terkunci
    Malam Hari
      Alarm Berbunyi
      Tempel Kartu
      Ambil Obat
    Jika Lupa
      Alarm Berhenti
      Status Missed
      Perawat Diberi Tahu
```

---

## 7. Alur Pengambilan Obat (Sequence)

Detail teknis alur saat pasien menempelkan kartu.

```mermaid
sequenceDiagram
    autonumber
    participant P as Pasien
    participant K as Kotak (TB Care Box)
    participant D as Dashboard Perawat

    Note over K: Jam 07:58 (2 menit sebelum jadwal)
    K->>P: Buzzer berbunyi 4x (Alarm Pengingat)
    K->>P: Layar: "Minum Obat!"
    
    Note over P: Jam 08.00
    P->>K: Menempelkan Kartu RFID
    K->>K: Memeriksa Database Pasien
    K->>K: Memeriksa Jam & Jadwal
    
    alt Jadwal Valid (Di dalam Window)
        K->>P: Pintu Terbuka (Servo Berputar)
        K->>P: Buzzer Berbunyi 1x (Sukses)
        K->>P: Layar: "Welcome!"
        P->>K: Ambil obat & Tutup pintu
        K->>D: Kirim Status "Taken" (Diambil)
        D->>D: Simpan ke Database
    else Di Luar Jadwal
        K->>P: Buzzer Berbunyi 3x (Gagal)
        K->>P: Layar: "Out of schedule"
        K->>D: Kirim Status "Denied" (Ditolak)
    end
```

---

## 8. Alur Kerja Perawat

Apa yang dilakukan perawat di Dashboard Web setiap hari.

```mermaid
flowchart TD
    A[Buka Dashboard Web] --> B{Login}
    B -->|Berhasil| C[Lihat Halaman Utama]
    B -->|Gagal| B
    
    C --> D{Menu Apa?}
    
    D -->|Pasien Baru| E[Klik Tambah Pasien]
    E --> F[Isi ID & Nama]
    F --> G[Scan Kartu RFID]
    G --> H[Klik Simpan]
    
    D -->|Atur Jadwal| I[Klik Tambah Jadwal]
    I --> J[Pilih Pasien & Jam]
    J --> K[Klik Simpan & Sync]
    
    D -->|Cek Kepatuhan| L[Buka Riwayat Akses]
    L --> M[Lihat Status Taken/Missed]
    M --> N{Ada Missed?}
    N -->|Ya| O[Hubungi Pasien/PMO]
    N -->|Tidak| P[Lanjutkan Pemantauan]
```

---

## 9. Alur Kerja Admin (Stok Ulang Obat)

Saat perawat perlu memasukkan obat ke dalam kotak.

```mermaid
sequenceDiagram
    autonumber
    participant PR as Perawat
    participant K as Kotak (TB Care Box)
    participant D as Dashboard

    PR->>K: Tempel Kartu Admin (590F033A)
    K->>K: Cek: Apakah UID Admin?
    
    alt UID Admin Terdaftar
        K->>PR: Pintu Terbuka (Tanpa Cek Jadwal)
        K->>PR: Layar: "Admin Access"
        PR->>K: Masukkan Obat Stok 1 Bulan
        PR->>K: Tutup Pintu
        K->>K: Kunci Otomatis 5 Detik
        K->>D: Kirim Log "Admin Access"
        D->>D: Simpan ke Access Logs
    else Bukan Admin
        K->>PR: Pintu Terkunci
        K->>PR: Buzzer 3x (Gagal)
    end
```

---

## 10. Siklus Harian Alat (Flowchart)

Bagaimana alat berperilaku sepanjang hari.

```mermaid
stateDiagram-v2
    [*] --> Standby: Alat Menyala
    
    Standby --> CekJadwal: Setiap Detik
    CekJadwal --> Standby: Belum Waktunya
    
    CekJadwal --> AlarmAktif: 2 Menit Sebelum Jadwal
    AlarmAktif --> AlarmAktif: Buzzer 4x Setiap 30 Detik
    AlarmAktif --> Standby: Pasien Tap Kartu (Taken)
    AlarmAktif --> Missed: 5 Menit Setelah Jadwal
    Missed --> Standby: Kirim Status ke Dashboard
    
    Standby --> AdminMode: Tap Kartu Admin
    AdminMode --> Standby: Kunci Otomatis 5 Detik
    
    Standby --> Offline: WiFi Terputus
    Offline --> Standby: WiFi Tersambung Kembali
```

---

## 11. Protokol Keselamatan Pasien

Jika terjadi masalah teknis, ini yang harus dilakukan.

```mermaid
graph TD
    A{Alat Bermasalah?} 
    
    A -->|Listrik Mati| B[Buka Kunci Manual]
    B --> C[Ambil Obat Manual]
    C --> D[Lapor Perawat]
    
    A -->|WiFi Mati| E[Obat Tetap Bisa Diambil]
    E --> F[Data Tertunda, Kirim Saat Online]
    
    A -->|Alat Error Total| G[Gunakan Kartu Admin]
    G --> H[Buka Pintu Paksa]
    H --> I[Lapor Teknisi]
    
    A -->|Lupa Jam| J[Alarm Berbunyi 4x]
    J --> K[Tap Kartu untuk Matikan]
```

---

## 12. Alur Troubleshooting

Jika alat tidak bekerja sesuai harapan.

```mermaid
flowchart TD
    Start([Alat Bermasalah]) --> Cek1{Kotak Menyala?}
    
    Cek1 -->|Tidak| Fix1[Cek Adaptor Listrik]
    Cek1 -->|Ya| Cek2{Layar Tampil?}
    
    Cek2 -->|Tidak| Fix2[Cek Kabel I2C / Ganti Alamat]
    Cek2 -->|Ya| Cek3{Buzzer Berbunyi?}
    
    Cek3 -->|Tidak| Fix3[Cek Jadwal di Dashboard]
    Cek3 -->|Ya| Cek4{Pintu Terbuka?}
    
    Cek4 -->|Tidak| Fix4[Cek Servo / Kabel Pin 13]
    Cek4 -->|Ya| Cek5{Data Masuk Web?}
    
    Cek5 -->|Tidak| Fix5[Cek WiFi & Koneksi Internet]
    Cek5 -->|Ya| Selesai([Alat Normal])
    
    Fix1 --> Selesai
    Fix2 --> Selesai
    Fix3 --> Selesai
    Fix4 --> Selesai
    Fix5 --> Selesai
```

---

## 13. Arti Bunyi dan Tampilan Layar

| Yang Terjadi | Artinya | Apa yang Harus Dilakukan? |
|--------------|---------|---------------------------|
| **Buzzer bunyi 1x pendek** | Akses diterima | Pintu terbuka, silakan ambil obat. |
| **Buzzer bunyi 3x pendek** | Akses ditolak | Kartu salah / di luar jadwal. Cek lagi jadwalnya. |
| **Buzzer bunyi 4x berulang** | Alarm pengingat | Segera tempelkan kartu pasien! |
| Layar **"Tap your card"** | Alat siap | Tempelkan kartu. |
| Layar **"08:00 in 15m"** | Jadwal berikutnya | Obat berikutnya jam 08:00, 15 menit lagi. |
| Layar **"Out of schedule"** | Di luar jadwal | Tunggu sampai jam yang ditentukan. |
| Layar **"WiFi OFFLINE"** | Tidak ada internet | Data belum masuk ke Dashboard. Hubungi perawat. |
| Layar **"Admin Access"** | Kartu admin terbaca | Pintu terbuka untuk stok ulang obat. |

---

## 14. Pertanyaan yang Sering Diajukan

**Tanya:** *Layar menampilkan "Data not synced" padahal jadwal sudah dibuat di web.*
**Jawab:** Pastikan kotak terhubung ke WiFi. Setelah itu, buka Dashboard → menu **Pasien** → klik **Sync ke Perangkat**.

**Tanya:** *Pintu tidak mengunci, selalu terbuka.*
**Jawab:** Matikan alat (cabut colokan), lalu nyalakan kembali. Pastikan tidak ada benda yang menghalangi pintu.

**Tanya:** *Kartu pasien hilang, bagaimana?*
**Jawab:** Beli kartu RFID baru. Buka Dashboard → edit pasien → ganti UID lama dengan UID kartu baru → Simpan.

**Tanya:** *Apakah data hilang jika listrik mati?*
**Jawab:** Tidak. Data tersimpan di internet (Cloud). Saat listrik menyala kembali, alat akan mengambil data terbaru otomatis.

**Tanya:** *Bagaimana kalau pasien benar-benar tidak bisa membuka kotak karena alat error?*
**Jawab:** Di bagian belakang kotak ada **kunci manual darurat** yang bisa dibuka paksa. Ini fitur keselamatan (Patient Safety).

**Tanya:** *Apakah alarm bisa dimatikan jika pasien sudah minum obat?*
**Jawab:** Ya. Setelah pasien menempelkan kartu dan mengambil obat, alarm otomatis berhenti. Jika pasien ingin mematikan alarm tanpa mengambil obat, tempelkan kartu (akan tercatat sebagai Taken).

---

*Dokumen.*
