/**
 * config.js — Semua konfigurasi terpusat
 * Jangan commit kredensial produksi ke repo publik.
 * Untuk demo, isi dengan kredensial Firebase project Anda sendiri.
 */

// ==================== FIREBASE ====================
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyAyESEm4npqTo-j2LNtK5yRER_-Jqb0ZWE",
  authDomain: "care-box-1684a.firebaseapp.com",
  projectId: "care-box-1684a",
  storageBucket: "care-box-1684a.firebasestorage.app",
  messagingSenderId: "733132708922",
  appId: "1:733132708922:web:08fa80960caf24e0bde903",
  measurementId: "G-0W4FXW33WX"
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
