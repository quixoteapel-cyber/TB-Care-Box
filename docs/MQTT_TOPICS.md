<div align="center">

**📡 MQTT Configuration Complete!**

Lanjut ke [TROUBLESHOOTING.md](TROUBLESHOOTING.md) untuk solusi error umum.

</div>
```

---

## 📄 3. `docs/TROUBLESHOOTING.md`

```markdown
# 🐞 Troubleshooting — TB Care Box

Panduan lengkap solusi error umum pada TB Care Box, dari login, MQTT, ESP32, sampai Firestore.

---

## 📑 Daftar Isi
- [Quick Diagnosis](#-quick-diagnosis)
- [Firebase & Auth](#-firebase--auth)
- [MQTT Connection](#-mqtt-connection)
- [ESP32 Hardware](#-esp32-hardware)
- [Sync Pasien & Jadwal](#-sync-pasien--jadwal)
- [RFID & Access](#-rfid--access)
- [Therapy Records](#-therapy-records)
- [Dashboard UI](#-dashboard-ui)
- [Debug Checklist](#-debug-checklist)

---

## 🔍 Quick Diagnosis

Sebelum detail, cek 3 hal ini dulu:

### 1. Buka Console Browser (F12)

Cari error merah. Screenshot dan catat pesan error-nya.

### 2. Buka Serial Monitor ESP32 (115200 baud)

Cari log `[MQTT]`, `[SYNC]`, `[RFID]`. Screenshot yang relevan.

### 3. Cek Firebase Console

Buka [console.firebase.google.com](https://console.firebase.google.com):
- **Authentication → Users**: akun ada?
- **Firestore → users**: dokumen ada? `role` & `is_active` benar?
- **Firestore → access_logs**: entry terbaru masuk?

---

## 🔐 Firebase & Auth

### ❌ Error: `auth/invalid-api-key`

**Artinya:** Firebase config salah atau API key invalid.

**Penyebab:**
1. `firebaseConfig` di `config.js` belum diisi
2. API key terpotong saat copy
3. Project Firebase belum aktif

**Fix:**
1. Buka Firebase Console → Project Settings → General
2. Scroll ke **Your apps** → copy ulang `firebaseConfig`
3. Paste ke `assets/js/config.js`
4. Commit & push
5. Hard refresh browser (`Ctrl+Shift+R`)

---

### ❌ Error: `auth/unauthorized-domain`

**Artinya:** Domain GitHub Pages belum di-whitelist.

**Fix:**

1. Firebase Console → **Authentication** → tab **Settings**
2. Scroll ke **Authorized domains**
3. Klik **Add domain**
4. Tambahkan: `USERNAME.github.io`
   - Contoh: `johndoe.github.io`
5. Klik **Add**
6. Tunggu 1 menit, coba login lagi

---

### ❌ Error: `auth/invalid-credential` atau `auth/wrong-password`

**Artinya:** Email/password salah.

**Fix:**

1. Firebase Console → **Authentication** → **Users**
2. Cari email yang dipakai login
3. Kalau tidak ada → **Add user** dulu
4. Kalau ada → klik user → **Reset password** atau hapus & buat ulang
5. Coba login lagi

---

### ❌ Error: `Missing or insufficient permissions`

**Artinya:** Firestore Rules menolak operasi.

**Penyebab:**
1. Rules belum di-publish
2. Dokumen `users/{uid}` tidak ada
3. `role` tidak valid
4. `is_active: false`

**Fix:**

1. **Cek Rules:**
   - Firebase Console → Firestore → Rules
   - Pastikan badge **"Published"** dengan timestamp terbaru
   - Copy `firestore.rules` dari repo → paste → **Publish**

2. **Cek Dokumen User:**
   - Firestore → collection `users` → cari document dengan ID = UID user
   - Pastikan fields:
     ```
     name: "Administrator"
     email: "admin@tbcare.local"
     role: "admin"        ← wajib
     is_active: true      ← wajib
     ```

3. **Cek UID sama persis:**
   - Authentication → Users → copy UID
   - Firestore → users → Document ID
   - Harus **sama persis** (case-sensitive, tanpa spasi)

---

### ❌ Login berhasil tapi stuck di "Memuat sistem..."

**Artinya:** `watchAuth` mendeteksi user tapi dokumennya invalid.

**Cek Console:**

```
[main] user invalid: no_doc
```

atau:

```
[main] user invalid: inactive
```

**Fix:**

| Log | Fix |
|-----|-----|
| `no_doc` | Buat dokumen `users/{uid}` di Firestore |
| `inactive` | Set `is_active: true` di dokumen |
| `no_role` | Set `role: "admin"` atau `"staff"` |
| `firestore_error` | Deploy rules, cek koneksi |

---

### ❌ Halaman redirect loop (login ↔ dashboard)

**Artinya:** Login valid tapi dashboard redirect balik ke login.

**Penyebab:** `login.html` redirect tanpa cek `users/{uid}`.

**Fix:** Update `login.html` dan `main.js` ke versi terbaru (yang cek dokumen user dulu sebelum redirect).

Cek Console, kalau muncul:

```
[login] user invalid: no_doc
```

berarti dokumen user belum ada.

---

## 📡 MQTT Connection

### ❌ ESP32: `rc=-2` (TLS fail)

**Artinya:** Handshake TLS gagal.

**Penyebab:**
1. CA Certificate salah/terpotong
2. NTP belum sync (cert expired)
3. SNI mismatch (multi-tenant broker)

**Fix:**

1. **Paste ulang CA Certificate** dari EMQX Console:
   - EMQX Console → Overview → **Download CA Certificate**
   - Buka file `.pem` dengan text editor
   - Copy seluruh isi (dari `-----BEGIN CERTIFICATE-----` sampai `-----END CERTIFICATE-----`)
   - Paste ke `ROOT_CA[]` di `tbcare.ino`

2. **Pastikan NTP sync:**
   - Serial Monitor harus muncul `[TIME] OK: ...`
   - Kalau `[TIME] FAILED` → ESP32 tidak bisa akses NTP
   - Cek WiFi, atau ganti NTP server:
     ```cpp
     configTzTime(TZ_INFO, "id.pool.ntp.org", "time.google.com");
     ```

3. **Test tanpa verifikasi (sementara):**
   ```cpp
   void initMQTT() {
     secureClient.setInsecure();  // ← bypass CA
     ...
   }
   ```
   Kalau connect → CA cert yang salah.

---

### ❌ ESP32: `rc=5` (Not authorized)

**Artinya:** Server tolak login.

**Penyebab:**
1. Username/password salah
2. Client ID duplikat (2 device pakai ID sama)
3. SNI hilang (multi-tenant broker)

**Fix:**

1. **Cek kredensial di EMQX Console:**
   - Access Control → Client Authentication
   - Pastikan `esp32_box` / `tbcare123` ada
   - Kalau tidak → **Add** baru

2. **Pakai Client ID unik:**
   ```cpp
   String cid = String(MQTT_CLIENT_ID) + "-" + String((uint32_t)ESP.getEfuseMac(), HEX);
   ```
   Jangan pakai `MQTT_CLIENT_ID` saja.

3. **Test dengan MQTTX** pakai kredensial sama:
   - Kalau MQTTX bisa → masalah SNI di ESP32
   - Kalau MQTTX juga gagal → kredensial salah

---

### ❌ ESP32: `rc=-4` (Timeout)

**Artinya:** Tidak bisa connect ke broker.

**Penyebab:**
1. WiFi tidak connect
2. Port 8883 diblokir firewall
3. DNS gagal resolve

**Fix:**

1. **Cek WiFi:**
   - Serial Monitor: `[WIFI] Connected SSID=... IP=...`
   - Kalau tidak muncul → reset WiFi (tahan BOOT 5 detik)

2. **Test port dari PC:**
   ```bash
   nc -zv r1166a60.aka.eu-central-1.emqxsl.com 8883
   ```
   Kalau gagal → jaringan/firewall blokir

3. **Ping host:**
   ```bash
   ping r1166a60.aka.eu-central-1.emqxsl.com
   ```

---

### ❌ ESP32 terus reconnect (connected → disconnect → connected)

**Penyebab:**
1. Client ID duplikat (2 device pakai ID sama)
2. Keep-alive terlalu pendek
3. Network tidak stabil

**Fix:**

1. **Cek Client ID:**
   - Setiap device harus unik
   - Pakai MAC address suffix:
     ```cpp
     String cid = String(MQTT_CLIENT_ID) + "-" + String((uint32_t)ESP.getEfuseMac(), HEX);
     ```

2. **Tingkatkan keep-alive:**
   ```cpp
   mqtt.setKeepAlive(60);  // dari 30
   ```

3. **Cek RSSI:**
   - Serial Monitor: `[WIFI] Connected ... IP=...`
   - Kalau RSSI < -80 dBm → sinyal lemah, dekatkan ke router

---

### ❌ Dashboard: MQTT offline / "Not authorized"

**Penyebab:**
1. `config.js` belum diupdate
2. Username/password beda dengan ESP32
3. Pakai port salah (1883 bukan 8084)

**Fix:**

1. **Cek `config.js`:**
   ```javascript
   export const mqttConfig = {
     url: "wss://r1166a60.aka.eu-central-1.emqxsl.com:8084/mqtt",
     username: "esp32_box",   // ← harus sama dengan ESP32
     password: "tbcare123",
     ...
   };
   ```

2. **Cek Console browser:**
   ```
   [MQTT] connecting to wss://...
   [MQTT] connected
   [MQTT] subscribed carebox/pasien/status
   ```
   Kalau `Not authorized` → kredensial salah.

3. **Hard refresh** browser (`Ctrl+Shift+R`).

---

### ❌ Dashboard: WebSocket error

**Artinya:** Browser tidak bisa connect ke WSS.

**Penyebab:**
1. Pakai `ws://` bukan `wss://`
2. Port salah
3. Firewall blokir

**Fix:**

- URL harus `wss://` (bukan `ws://`)
- Port harus `8084` (WebSocket over TLS)
- Path harus `/mqtt`
- Contoh benar:
  ```
  wss://r1166a60.aka.eu-central-1.emqxsl.com:8084/mqtt
  ```

---

## 🔧 ESP32 Hardware

### ❌ LCD blank / tidak menyala

**Penyebab:**
1. Alamat I2C salah (`0x27` vs `0x3F`)
2. Kabel SDA/SCL tertukar
3. Backlight mati (potensiometer)

**Fix:**

1. **Coba alamat lain:**
   ```cpp
   LiquidCrystal_I2C lcd(0x3F, 16, 2);  // coba 0x3F
   ```

2. **Scan I2C address:**
   Upload sketch I2C scanner:
   ```cpp
   #include <Wire.h>
   void setup() {
     Wire.begin(21, 22);
     Serial.begin(115200);
     for (byte i = 8; i < 120; i++) {
       Wire.beginTransmission(i);
       if (Wire.endTransmission() == 0) {
         Serial.print("Found: 0x");
         Serial.println(i, HEX);
       }
     }
   }
   void loop() {}
   ```
   Lihat Serial Monitor untuk alamat yang muncul.

3. **Cek wiring:**
   - SDA → GPIO 21
   - SCL → GPIO 22
   - VCC → 5V/VIN
   - GND → GND

4. **Potensiometer:** putar untuk atur kontras.

---

### ❌ RFID tidak baca kartu

**Penyebab:**
1. Wiring RC522 salah
2. Power tidak cukup (3.3V)
3. Kartu rusak / jarak terlalu jauh

**Fix:**

1. **Cek wiring RC522:**

   | ESP32 | RC522 |
   |-------|-------|
   | GPIO 5 (SS) | SDA |
   | GPIO 23 | MOSI |
   | GPIO 19 | MISO |
   | GPIO 18 | SCK |
   | GPIO 4 | RST |
   | 3.3V | 3.3V |
   | GND | GND |

2. **Pastikan pakai 3.3V**, bukan 5V (RC522 bisa rusak).

3. **Jarak kartu:** tempel langsung ke reader (max 3 cm).

4. **Test RC522:**
   Upload sketch `MFRC522/examples/DumpInfo/DumpInfo.ino`, cek Serial Monitor.

---

### ❌ Servo tidak bergerak / getar

**Penyebab:**
1. Power tidak cukup (servo butuh arus besar)
2. Wiring salah
3. Brownout (ESP32 restart saat servo gerak)

**Fix:**

1. **Pakai power eksternal 5V:**
   - Servo VCC → adaptor 5V 2A
   - Servo GND → GND adaptor + GND ESP32 (common ground)
   - Signal → GPIO 13

2. **Tambahkan kapasitor:**
   - 100–470µF di antara VCC servo dan GND

3. **Test servo:**
   ```cpp
   #include <ESP32Servo.h>
   Servo s;
   void setup() { s.attach(13); }
   void loop() {
     s.write(0);   delay(1000);
     s.write(90);  delay(1000);
   }
   ```

---

### ❌ Buzzer tidak bunyi

**Penyebab:**
1. Buzzer pasif (butuh PWM), bukan aktif
2. Wiring salah
3. Polaritas terbalik

**Fix:**

1. **Cek tipe buzzer:**
   - **Aktif** → tinggal `digitalWrite(HIGH)` = bunyi
   - **Pasif** → butuh `tone()` PWM

2. **Kode buzzer aktif:**
   ```cpp
   void beep() {
     digitalWrite(BUZZER_PIN, HIGH);
     delay(100);
     digitalWrite(BUZZER_PIN, LOW);
   }
   ```

3. **Kalau pasif:**
   ```cpp
   tone(BUZZER_PIN, 2000, 100);  // 2kHz, 100ms
   ```

---

## 🔄 Sync Pasien & Jadwal

### ❌ Serial Monitor: `[SYNC] Patients loaded: 0`

**Artinya:** Payload sync sampai tapi kosong.

**Penyebab:**
1. Tidak ada pasien aktif dengan RFID UID
2. Filter di `buildSyncPayload()` salah
3. Pasien belum disimpan

**Fix:**

1. **Cek Preview Payload:**
   - Dashboard → menu **Pasien**
   - Scroll bawah ke **Preview Payload Sync**
   - Pastikan `patients` **tidak kosong**

2. **Cek pasien:**
   - Pasien `is_active: true`?
   - `rfid_uid` tidak kosong?

3. **Klik Sync manual:**
   - Tombol **Sync ke Perangkat**

---

### ❌ Serial Monitor: tidak muncul `[MQTT] <- carebox/pasien/sync`

**Artinya:** ESP32 tidak terima pesan.

**Penyebab:**
1. ESP32 belum subscribe
2. Dashboard tidak publish
3. Topik salah

**Fix:**

1. **Cek ESP32 subscribe:**
   - Serial Monitor harus muncul:
     ```
     [MQTT] Subscribed: carebox/pasien/sync, carebox/pasien/request
     ```
   - Kalau tidak → ESP32 belum connect

2. **Cek dashboard publish:**
   - Console browser harus muncul:
     ```
     [patients] published: true
     ```
   - Kalau `false` → MQTT dashboard belum connect

3. **Cek topik sama:**
   - ESP32: `TOPIC_SYNC = "carebox/pasien/sync"`
   - Web: `TOPICS.sync = "carebox/pasien/sync"`
   - Harus **sama persis**

---

### ❌ Sync sampai tapi jadwal kosong

**Artinya:** `[SYNC] Schedules loaded: 0`.

**Penyebab:**
1. Tidak ada jadwal `is_active: true`
2. Filter `buildSyncPayload()` salah
3. Jadwal sudah lewat window

**Fix:**

1. **Cek jadwal:**
   - Dashboard → menu **Jadwal**
   - Pastikan ada jadwal dengan status **Aktif**

2. **Cek Preview Payload:**
   - Harus ada `schedules: [...]` tidak kosong

3. **Cek `startUnix`:**
   - Kalau sudah lewat, otomatis maju ke besok
   - Kalau belum lewat, pakai jam hari ini

---

## 📇 RFID & Access

### ❌ Tap kartu: "Unknown card"

**Artinya:** UID tidak terdaftar di cache ESP32.

**Penyebab:**
1. UID beda (typo, spasi, case)
2. Pasien belum sync
3. Pasien `is_active: false`

**Fix:**

1. **Cek Serial Monitor:**
   ```
   [RFID] ❌ UID tidak ditemukan
     '895CDEE6' vs '895CDEE8'    ← beda di digit terakhir
   ```

2. **Cek di dashboard:**
   - Menu **Pasien**
   - Cari pasien → Edit
   - RFID UID: pastikan **sama persis** dengan kartu fisik

3. **Sync ulang:**
   - Klik **Sync ke Perangkat**

---

### ❌ Tap kartu: "Out of schedule"

**Artinya:** UID valid, tapi sekarang di luar window jadwal.

**Penyebab:**
1. Jam sekarang di luar window (2m sebelum – 5m sesudah)
2. Timezone ESP32 salah
3. Jam jadwal sudah lewat

**Fix:**

1. **Cek Serial Monitor:**
   ```
   [RFID] ❌ Tidak ada jadwal match
     sched[0] patientId=PAT-002 diff=120 min   ← 120 menit lagi
   ```

2. **Cek window:**
   - Window akses: `startUnix - 2 menit` s/d `startUnix + 5 menit`
   - Kalau `diff > 5` → belum masuk
   - Kalau `diff < -5` → sudah lewat

3. **Set jadwal 2 menit dari sekarang:**
   - Dashboard → **Jadwal** → tambah
   - Jam: **sekarang + 2 menit**
   - Save → sync → tap

---

### ❌ Tap kartu: "Data not synced"

**Artinya:** Cache ESP32 kosong (`patientCount == 0` atau `scheduleCount == 0`).

**Fix:**

1. **Klik Sync manual:**
   - Dashboard → menu **Pasien** → **Sync ke Perangkat**

2. **Cek Serial Monitor:**
   ```
   [SYNC] ✅ Patients loaded: 2
   [SYNC] ✅ Schedules loaded: 2
   ```

3. **Kalau tidak muncul**, sync gagal. Cek topik MQTT + MQTT status.

---

### ❌ Tap kartu: "No time sync"

**Artinya:** ESP32 belum sync NTP.

**Penyebab:**
1. WiFi tidak connect
2. NTP server tidak bisa diakses
3. Sync belum selesai

**Fix:**

1. **Tunggu boot selesai:**
   - Serial Monitor: `[TIME] OK: ...`
   - Biasanya 5–10 detik setelah WiFi connect

2. **Kalau `[TIME] FAILED`:**
   - Cek WiFi
   - Ganti NTP server:
     ```cpp
     configTzTime("WIB-7", "id.pool.ntp.org", "time.google.com");
     ```

3. **Restart ESP32** kalau masih gagal.

---

### ❌ Admin UID tidak bebas akses

**Artinya:** UID admin tidak masuk `ADMIN_UIDS[]`.

**Fix:**

1. **Cek `tbcare.ino`:**
   ```cpp
   const char* ADMIN_UIDS[] = {
     "590F033A"    // ← UID admin
   };
   ```

2. **Pastikan UID uppercase** (meskipun firmware normalize).

3. **Upload ulang** firmware.

4. **Cek Serial Monitor** saat tap admin:
   ```
   [RFID] 🔑 ADMIN — akses bebas
   ```

---

## 📋 Therapy Records

### ❌ Therapy Records kosong

**Artinya:** Tidak ada entry `therapy_records` di Firestore.

**Penyebab:**

| # | Penyebab | Cek |
|---|----------|-----|
| 1 | Tap di luar window (denied) | Console: `access_log ... denied` |
| 2 | `schedule_id` kosong | Preview Payload tidak ada `schedule_id` |
| 3 | `is_admin: true` | Console: `accessDoc.is_admin === true` |
| 4 | Rules menolak | Console: `permission-denied` |

**Fix:**

1. **Tap dalam window** (2m sebelum – 5m sesudah jam jadwal)

2. **Cek Preview Payload**:
   - Menu **Pasien** → scroll bawah
   - Harus ada `"schedule_id": "xxx"`

3. **Cek Console browser** setelah tap:
   ```
   [firestore] access_log saved: xxx | granted | Pasien
   [firestore] therapy_record saved: PAT-002_xxx_2026-12-09   ← harus muncul
   ```

4. **Kalau `therapy_record saved` tidak muncul**:
   - Cek `accessDoc.is_admin` di Console
   - Kalau `true` padahal tap pasien → bug firmware
   - Kalau `false` → cek `schedule_id` di `accessDoc`

---

### ❌ Therapy Records tidak muncul di dashboard

**Artinya:** Data ada di Firestore tapi dashboard tidak menampilkan.

**Fix:**

1. **Cek Firestore Console:**
   - Firestore → collection `therapy_records`
   - Kalau ada data → masalah di frontend
   - Kalau kosong → masalah di persist

2. **Cek Console browser:**
   - Buka menu **Therapy Records**
   - Cari error query

3. **Refresh halaman** (`Ctrl+Shift+R`).

---

## 🎨 Dashboard UI

### ❌ Halaman blank / putih

**Penyebab:**
1. JavaScript error
2. Config belum diisi
3. Firebase init gagal

**Fix:**

1. **Buka Console (F12):**
   - Cari error merah
   - Screenshot & catat

2. **Cek `config.js`:**
   - `firebaseConfig` sudah diisi?
   - `mqttConfig` sudah diisi?

3. **Cek Network tab:**
   - Semua file `assets/js/*.js` loaded 200?
   - Kalau 404 → file belum di-push

---

### ❌ Menu sidebar tidak muncul

**Penyebab:**
1. `initShell()` tidak dipanggil
2. User `role` kosong
3. JavaScript error

**Fix:**

1. **Cek Console:**
   ```
   [main] user valid: admin@tbcare.local admin
   ```

2. **Kalau `user.role` kosong**:
   - Firestore → `users/{uid}` → set `role: "admin"`

3. **Kalau tidak ada log `[main]`**:
   - `watchAuth` tidak trigger
   - Cek Firebase config

---

### ❌ Toast / modal tidak muncul

**Penyebab:**
1. `ui.js` tidak ter-load
2. CSS `z-index` salah
3. JavaScript error sebelum `modal()`

**Fix:**

1. **Cek Network tab:** `ui.js` loaded?
2. **Cek Console:** error di `ui.js`?
3. **Hard refresh** (`Ctrl+Shift+R`)

---

## ✅ Debug Checklist

Gunakan checklist ini kalau ada masalah:

### Firebase

- [ ] Project Firebase dibuat
- [ ] Authentication → Email/Password enabled
- [ ] User admin dibuat (email + password)
- [ ] Firestore database dibuat (region asia-southeast2)
- [ ] Collection `users` ada
- [ ] Document `users/{uid}` ada (UID = dari Auth)
- [ ] Field `role: "admin"` ada
- [ ] Field `is_active: true` ada
- [ ] Web App didaftarkan
- [ ] `firebaseConfig` di-copy ke `config.js`
- [ ] Authorized domains: `USERNAME.github.io`
- [ ] Rules sudah di-publish
- [ ] Rules allow read/write ke semua collection

### MQTT

- [ ] EMQX Cloud cluster aktif
- [ ] Client Authentication dibuat (`esp32_box`)
- [ ] CA Certificate di-download
- [ ] CA Certificate di-paste ke `tbcare.ino`
- [ ] ESP32 `MQTT_USER` & `MQTT_PASS` sama dengan dashboard
- [ ] ESP32 port 8883, Web port 8084
- [ ] ESP32 subscribe `carebox/pasien/sync` & `request`
- [ ] Dashboard subscribe `carebox/pasien/access`, `denied`, `status`
- [ ] Status: ESP32 `[MQTT] Connected` ✅
- [ ] Status: Dashboard "MQTT terhubung" ✅

### ESP32

- [ ] WiFi connect (SSID + IP muncul)
- [ ] NTP sync (`[TIME] OK`)
- [ ] MQTT connect (`[MQTT] Connected`)
- [ ] Serial Monitor 115200 baud
- [ ] LCD menyala (alamat I2C benar)
- [ ] RC522 bisa baca kartu (LED buzzer saat tap)
- [ ] Servo bergerak saat granted
- [ ] Buzzer bunyi

### Sync

- [ ] Preview Payload tidak kosong
- [ ] Serial Monitor `[SYNC] Patients loaded: N` (N > 0)
- [ ] Serial Monitor `[SYNC] Schedules loaded: M` (M > 0)
- [ ] Setiap jadwal punya `schedule_id`
- [ ] `startUnix` = jam hari ini/besok (bukan kemarin)

### RFID & Access

- [ ] Tap kartu dalam window (2m sebelum – 5m sesudah)
- [ ] UID di Firestore = UID kartu fisik
- [ ] Pasien `is_active: true`
- [ ] Serial Monitor: `[RFID] ✅ GRANTED` atau DENIED
- [ ] `access_logs` di Firestore terisi

### Therapy Records

- [ ] Tap saat granted (bukan denied)
- [ ] `schedule_id` ada di payload
- [ ] `is_admin: false` di access log
- [ ] Console: `[firestore] therapy_record saved: xxx`

---

## 🆘 Kalau Masih Gagal — Kirim Info Ini

Kalau setelah semua langkah masih gagal, kirim ke developer:

### 1. Screenshot Console Browser

- Buka DevTools (F12) → Console
- Screenshot semua error merah & log penting

### 2. Serial Monitor ESP32

- Copy-paste log dari boot sampai error
- Minimal 30 baris terakhir

### 3. Screenshot Firestore

- Collection yang bermasalah
- Contoh: `users`, `access_logs`, `therapy_records`

### 4. Isi `config.js` (sensor kredensial)

- Blur API key / password
- Perlihatkan struktur

### 5. Network Tab

- DevTools → Network → filter `firestore` atau `mqtt`
- Status code request (200, 403, 400)

---

## 📚 Referensi

- [Firebase Errors](https://firebase.google.com/docs/auth/admin/errors)
- [MQTT Essentials](https://www.hivemq.com/mqtt-essentials/)
- [EMQX Troubleshooting](https://docs.emqx.com/en/emqx/latest/faq/faq.html)
- [ESP32 Arduino Core](https://docs.espressif.com/projects/arduino-esp32/en/latest/)
