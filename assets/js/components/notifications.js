/**
 * components/notifications.js — Hub notifikasi realtime
 * Sumber: MQTT access/denied
 *
 * CATATAN: Tidak import Devices dari firestore.js
 * karena kalau collection devices belum ada / rules blok,
 * seluruh modul bisa gagal load → dashboard stuck "Memuat sistem..."
 */
import { on, TOPICS } from "../mqtt.js";

const items = [];
const listeners = [];
let _initialized = false;

export function initNotifications() {
  if (_initialized) {
    console.log("[notif] already initialized, skip");
    return;
  }
  _initialized = true;

  console.log("[notif] initNotifications start");

  on("message", (topic, data) => {
    try {
      if (topic === TOPICS.access) {
        push({
          type: "success",
          title: "Akses Diberikan",
          message: `${data.name || data.uid || "?"} — ${data.reason || ""}`
        });
      } else if (topic === TOPICS.denied) {
        push({
          type: "danger",
          title: "Akses Ditolak",
          message: `${data.name || data.uid || "?"} — ${data.reason || ""}`
        });
      }
    } catch (e) {
      console.warn("[notif] push error:", e);
    }
  });

  console.log("[notif] initNotifications done");
}

function push(n) {
  n.ts = new Date();
  n.read = false;
  items.unshift(n);
  if (items.length > 50) items.pop();
  listeners.forEach(fn => {
    try { fn(items); } catch (e) { console.warn("[notif] listener error:", e); }
  });
}

export function getNotifications() { return items; }

export function subscribe(cb) {
  listeners.push(cb);
  cb(items);
  return () => {
    const i = listeners.indexOf(cb);
    if (i >= 0) listeners.splice(i, 1);
  };
}

export function markAllRead() {
  items.forEach(i => i.read = true);
  listeners.forEach(fn => { try { fn(items); } catch (e) {} });
}

export function clearAll() {
  items.length = 0;
  listeners.forEach(fn => { try { fn(items); } catch (e) {} });
}
