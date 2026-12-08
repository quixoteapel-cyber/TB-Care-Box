/**
 * mqtt.js — MQTT client Web (WSS + Auth)
 * Auto-persist access logs + therapy records ke Firestore
 */
import { mqttConfig, TOPICS } from "./config.js";

let client = null;
const listeners = {
  connect: [],
  disconnect: [],
  message: []
};

export function on(event, fn) {
  if (listeners[event]) listeners[event].push(fn);
}

function emit(event, ...args) {
  (listeners[event] || []).forEach(fn => {
    try { fn(...args); } catch (e) { console.error("[mqtt] listener error", e); }
  });
}

export function connectMQTT() {
  if (client) return client;

  console.log("[MQTT] connecting to", mqttConfig.url);
  client = mqtt.connect(mqttConfig.url, {
    clientId: mqttConfig.clientId,
    username: mqttConfig.username || undefined,
    password: mqttConfig.password || undefined,
    ...mqttConfig.options
  });

  client.on("connect", () => {
    console.log("[MQTT] connected");
    [TOPICS.access, TOPICS.denied, TOPICS.status].forEach(t => {
      client.subscribe(t, { qos: 1 }, err => {
        if (err) console.error("[MQTT] subscribe", t, err);
        else     console.log("[MQTT] subscribed", t);
      });
    });
    publish(TOPICS.request, {});
    emit("connect");
  });

  client.on("message", async (topic, payload) => {
    let data = null;
    try { data = JSON.parse(payload.toString()); }
    catch { data = payload.toString(); }

    if (topic === TOPICS.access || topic === TOPICS.denied) {
      try {
        await persistAccessLog(topic, data);
      } catch (e) {
        console.error("[MQTT] persist access log failed:", e);
      }
    }

    emit("message", topic, data);
  });

  client.on("offline",   () => { console.warn("[MQTT] offline"); emit("disconnect"); });
  client.on("reconnect", () => console.log("[MQTT] reconnecting..."));
  client.on("error",     (e) => console.error("[MQTT] error:", e));

  return client;
}

// ==================== AUTO-PERSIST ====================
async function persistAccessLog(topic, data) {
  const { db } = await import("./firebase.js");
  const {
    doc, setDoc, serverTimestamp
  } = await import("https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js");

  const isGranted = topic === TOPICS.access;
  const eventId = data.event_id || `${data.device_id || "dev"}_${data.ts || Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const ts = data.ts ? new Date(data.ts * 1000) : new Date();

  const accessDoc = {
    event_id:     eventId,
    device_id:    data.device_id || data.device || "unknown",
    patient_id:   data.patient_id || data.patientId || null,
    patient_name: data.patient_name || data.name || null,
    rfid_uid:     data.rfid_uid || data.uid || null,
    schedule_id:  data.schedule_id || data.scheduleId || null,
    status:       isGranted ? "granted" : "denied",
    reason:       data.reason || (isGranted ? "valid_schedule" : "unknown"),
    notes:        data.notes || (isGranted ? "Akses berhasil" : "Akses ditolak"),
    is_admin:     data.is_admin === true,
    role:         data.role || (data.is_admin ? "admin" : "patient"),
    timestamp:    ts
  };

  await setDoc(doc(db, "access_logs", eventId), accessDoc, { merge: true });
  console.log("[firestore] access_log saved:", eventId, "|", accessDoc.status, "|", accessDoc.patient_name || "unknown");

  if (
    isGranted &&
    !data.is_admin &&
    accessDoc.patient_id &&
    accessDoc.patient_id !== "ADMIN" &&
    accessDoc.schedule_id
  ) {
    try {
      const wib = new Date(ts.getTime() + 7 * 3600 * 1000);
      const scheduledDate = wib.toISOString().slice(0, 10);
      const scheduledTime = wib.toTimeString().slice(0, 5);

      const recordId = `${accessDoc.patient_id}_${accessDoc.schedule_id}_${scheduledDate}`;
      const record = {
        record_id:      recordId,
        patient_id:     accessDoc.patient_id,
        schedule_id:    accessDoc.schedule_id,
        scheduled_date: scheduledDate,
        scheduled_time: scheduledTime,
        status:         "taken",
        recorded_at:    serverTimestamp(),
        notes:          "Akses berhasil tercatat - obat diambil"
      };

      await setDoc(doc(db, "therapy_records", recordId), record, { merge: true });
      console.log("[firestore] therapy_record saved:", recordId);
    } catch (e) {
      console.warn("[firestore] therapy_record save failed:", e);
    }
  }
}

export function publish(topic, obj) {
  if (!client || !client.connected) {
    console.warn("[MQTT] not connected, skip publish:", topic);
    return false;
  }
  const ok = client.publish(topic, JSON.stringify(obj), { qos: 1 });
  return ok;
}

export function isConnected() {
  return client && client.connected;
}

export { TOPICS };
