/**
 * components/notifications.js — Hub notifikasi realtime
 * Sumber: MQTT access/denied + Firestore device status
 */
import { on, TOPICS } from "../mqtt.js";
import { Devices } from "../firestore.js";

const items = [];
const listeners = [];

export function initNotifications() {
  // MQTT: access / denied
  on("message", (topic, data) => {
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
  });

  // Firestore: device offline
  Devices.watch(list => {
    list.forEach(d => {
      if (d.online === false && !d._notified) {
        // cegah spam: tandai lokal
        d._notified = true;
      }
    });
  });
}

function push(n) {
  n.ts = new Date();
  n.read = false;
  items.unshift(n);
  if (items.length > 50) items.pop();
  listeners.forEach(fn => fn(items));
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
  listeners.forEach(fn => fn(items));
}

export function clearAll() {
  items.length = 0;
  listeners.forEach(fn => fn(items));
}
