/**
 * config.js — Semua konfigurasi terpusat
 * Jangan commit kredensial produksi ke repo publik.
 * Untuk demo, isi dengan kredensial Firebase project Anda sendiri.
 */

// ==================== FIREBASE ====================
export const firebaseConfig = {
  apiKey:            "YOUR_API_KEY",
  authDomain:        "YOUR_PROJECT.firebaseapp.com",
  projectId:         "YOUR_PROJECT_ID",
  storageBucket:     "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId:             "YOUR_APP_ID"
};

// ==================== MQTT ====================
export const mqttConfig = {
  url:      "wss://broker.hivemq.com:8884/mqtt",
  username: "",
  password: "",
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
  status:  "carebox/pasien/status",
  request: "carebox/pasien/request",
  sync:    "carebox/pasien/sync",
  access:  "carebox/pasien/access",
  denied:  "carebox/pasien/denied"
};

// ==================== APP ====================
export const APP = {
  name:           "TB Care Box",
  timezone:       "Asia/Jakarta",
  deviceTimeoutSec: 90,       // dianggap offline jika tidak ada heartbeat
  version:        "1.0.0"
};
