# TB Care Box

IoT Healthcare Monitoring Dashboard untuk Smart Medicine Box berbasis ESP32 + RFID + MQTT + Firebase.

## Fitur

- ✅ Login Firebase Auth dengan role (Admin / Healthcare Staff)
- ✅ Dashboard statistik + device monitoring realtime
- ✅ Manajemen Pasien + RFID UID
- ✅ Jadwal Terapi (medication schedules)
- ✅ Access Logs + Therapy Records
- ✅ Device monitoring via MQTT (HiveMQ)
- ✅ Notification center realtime
- ✅ Responsive (desktop + mobile)
- ✅ Firestore Security Rules dengan role-based access

## Tech Stack

- HTML + CSS + Vanilla JS (ES Modules)
- Firebase Auth + Firestore (modular SDK v10)
- MQTT.js (WSS)
- Chart.js + Lucide Icons
- Deploy: GitHub Pages (static, tanpa backend)

## Arsitektur

```
ESP32 (RFID) --> MQTT broker (HiveMQ)
                       |
                       |---> Web dashboard (browser, MQTT.js WSS)
                       |---> Cloud Functions (opsional, MQTT -> Firestore)
                       |
Browser <--> Firestore (via Firebase SDK)
```

Dashboard membaca data dari Firestore untuk CRUD, dan dari MQTT untuk event realtime (access log, device status).

## Setup Cepat

1. Clone repository
2. Copy `assets/js/config.js.example` → `assets/js/config.js`
3. Isi kredensial Firebase dan MQTT
4. Deploy ke GitHub Pages (lihat `docs/DEPLOYMENT.md`)
5. Buat user admin pertama (lihat `docs/FIREBASE_SETUP.md`)

## Struktur

Lihat `docs/PROJECT_OVERVIEW.md` untuk struktur folder lengkap.

## Dokumentasi

- [Installation](docs/INSTALLATION.md)
- [Firebase Setup](docs/FIREBASE_SETUP.md)
- [Firestore Schema](docs/FIRESTORE_SCHEMA.md)
- [HiveMQ Setup](docs/HIVEMQ_SETUP.md)
- [MQTT Topics](docs/MQTT_TOPICS.md)
- [ESP32 Integration](docs/ESP32_INTEGRATION.md)
- [Event Ingestion](docs/EVENT_INGESTION.md)
- [Deployment](docs/DEPLOYMENT.md)
- [Troubleshooting](docs/TROUBLESHOOTING.md)

## Lisensi

Internal project — TB Care Box.
```

---

## 1️⃣7️⃣ `.gitignore`

```
# Sensitive config
assets/js/config.js
.env
.env.local

# Logs
*.log
npm-debug.log*

# OS
.DS_Store
Thumbs.db

# IDE
.vscode/
.idea/
*.swp

# Node
node_modules/

# Firebase
.firebase/
firebase-debug.log
```

---

## 📄 Dokumentasi (`docs/`)

Saya buatkan ringkas — bisa diperluas nanti:

### `docs/DEPLOYMENT.md`

```markdown
# Deployment ke GitHub Pages

1. **Buat repository GitHub** (public atau private dengan Pages aktif)

2. **Push kode**
   ```bash
   git init
   git add .
   git commit -m "Initial commit"
   git branch -M main
   git remote add origin https://github.com/USERNAME/tb-care-box.git
   git push -u origin main
   ```

3. **Aktifkan GitHub Pages**
   - Settings → Pages
   - Source: `Deploy from a branch`
   - Branch: `main` / `root`
   - Save

4. **Authorize domain di Firebase**
   - Firebase Console → Authentication → Settings → Authorized domains
   - Tambahkan `USERNAME.github.io`

5. **Update Firebase config** di `assets/js/config.js` dengan `authDomain` project Anda

6. **Akses**: `https://USERNAME.github.io/tb-care-box/`
```

### `docs/MQTT_TOPICS.md`

```markdown
# MQTT Topics

Base: `carebox/pasien`

| Topic | Arah | Payload |
|-------|------|---------|
| `carebox/pasien/status`  | ESP → Web | `{device, online, ip, rssi, patients, schedules, doorOpen, uptime}` |
| `carebox/pasien/request` | Web → ESP | `{}` |
| `carebox/pasien/sync`    | Web → ESP | `{patients:[], schedules:[]}` |
| `carebox/pasien/access`  | ESP → Web | `{device, uid, patientId, name, granted, reason, ts}` |
| `carebox/pasien/denied`  | ESP → Web | `{device, uid, patientId, name, granted:false, reason, ts}` |

## Koneksi

| Client | Protokol | URL |
|--------|----------|-----|
| ESP32  | MQTT/TLS | `broker.hivemq.com:8883` |
| Web    | MQTT/WSS | `wss://broker.hivemq.com:8884/mqtt` |
```

### `docs/FIREBASE_SETUP.md`

```markdown
# Firebase Setup

1. Buka https://console.firebase.google.com
2. **Create Project** → beri nama `tb-care-box`
3. **Authentication** → Get Started → Enable **Email/Password**
4. **Firestore Database** → Create Database → Production mode → region `asia-southeast2`
5. **Project Settings** → Add Web App → copy config
6. Paste ke `assets/js/config.js`
7. **Buat akun Admin**:
   - Authentication → Users → Add user (email + password)
   - Copy UID
   - Firestore → Create collection `users` → doc ID = UID → fields:
     ```
     name: "Administrator"
     email: "admin@example.com"
     role: "admin"
     is_active: true
     ```
8. **Deploy security rules** — copy `firestore.rules` ke Firebase Console → Firestore → Rules
```

---

## ✅ Laporan Implementasi

### Fitur Selesai
| Fitur | Status |
|-------|--------|
| Login Firebase Auth | ✅ |
| Role guard (Admin/Staff) | ✅ |
| Dashboard shell + sidebar + topbar | ✅ |
| Router hash-based | ✅ |
| MQTT client (WSS) | ✅ |
| Notification center | ✅ |
| Page: Dashboard (statistik + chart) | ✅ |
| Page: Patients (CRUD + filter) | ✅ (template, siap diperluas) |
| Page: Schedules / Logs / Devices / Settings | 🟡 placeholder — siap diisi mengikuti pola `patients.js` |
| Firestore Security Rules | ✅ |
| Responsive CSS | ✅ |
| Dokumentasi | ✅ (ringkas, bisa diperluas) |

### Perlu Konfigurasi Eksternal
- **Firebase project** (API key, authDomain, dll.) → isi `assets/js/config.js`
- **HiveMQ Cloud** (kalau naik dari public broker) → isi kredensial di `config.js`
- **Akun Admin pertama** → buat manual di Firebase Console
- **Event ingestion** MQTT → Firestore → deploy Cloud Function (lihat `docs/EVENT_INGESTION.md`)

### Cara Menjalankan
```bash
# Clone & masuk folder
git clone <repo> && cd tb-care-box

# Jalankan static server lokal (karena pakai ES Module)
npx serve .
# atau
python -m http.server 8000

# Buka http://localhost:3000 (atau 8000)
```
