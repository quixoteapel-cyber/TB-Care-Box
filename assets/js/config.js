/**
 * config.js — Konfigurasi Firebase + MQTT
 *
 * MQTT: EMQX Cloud Serverless (WSS + Auth)
 *   Web  : wss://r1166a60.aka.eu-central-1.emqxsl.com:8084/mqtt
 *   ESP32: mqtts://r1166a60.aka.eu-central-1.emqxsl.com:8883 (lihat tbcare.ino)
 *
 * Penting:
 *   - username/password di sini HARUS SAMA dengan yang di tbcare.ino
 *   - username/password BUKAN email login konsol EMQX
 *   - buat di EMQX Console -> Access Control -> Client Authentication
 */

// ==================== FIREBASE ====================
export const firebaseConfig = {
  apiKey:            "AIzaSyAyESEm4npqTo-j2LNtK5yRER_-Jqb0ZWE",
  authDomain:        "care-box-1684a.firebaseapp.com",
  projectId:         "care-box-1684a",
  storageBucket:     "care-box-1684a.firebasestorage.app",
  messagingSenderId: "733132708922",
  appId:             "1:733132708922:web:08fa80960caf24e0bde903",
  measurementId:     "G-W4FXW33WX"
};

// ==================== MQTT (EMQX Cloud WSS) ====================
export const mqttConfig = {
  url:      "wss://r1166a60.aka.eu-central-1.emqxsl.com:8084/mqtt",

  // ↓↓↓ GANTI dengan username & password yang Anda buat di EMQX Cloud Console ↓↓↓
  //     (Access Control -> Client Authentication)
  //     HARUS SAMA dengan MQTT_USER & MQTT_PASS di tbcare.ino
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

// ==================== TOPICS ====================
export const TOPICS = {
  status:       "carebox/pasien/status",
  request:      "carebox/pasien/request",
  sync:         "carebox/pasien/sync",
  access:       "carebox/pasien/access",
  denied:       "carebox/pasien/denied",
  scan_result:  "carebox/pasien/scan_result"
};

// ==================== APP ====================
export const APP = {
  name:             "TB Care Box",
  timezone:         "Asia/Jakarta",
  deviceTimeoutSec: 90,
  version:          "1.0.0"
};
