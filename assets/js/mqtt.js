/**
 * mqtt.js — MQTT client terpisah dari UI
 * Subscribe & publish via API sederhana.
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
    try { fn(...args); } catch (e) { console.error(e); }
  });
}

export function connectMQTT() {
  if (client) return client;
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
      });
    });
    // minta status
    publish(TOPICS.request, {});
    emit("connect");
  });

  client.on("message", (topic, payload) => {
    let data = null;
    try { data = JSON.parse(payload.toString()); }
    catch { data = payload.toString(); }
    emit("message", topic, data);
  });

  client.on("offline", () => emit("disconnect"));
  client.on("error",   e => console.error("[MQTT] error", e));
  client.on("reconnect", () => console.log("[MQTT] reconnecting..."));

  return client;
}

export function publish(topic, obj) {
  if (!client || !client.connected) {
    console.warn("[MQTT] not connected, skip publish", topic);
    return false;
  }
  client.publish(topic, JSON.stringify(obj), { qos: 1 });
  return true;
}

export function isConnected() {
  return client && client.connected;
}

export { TOPICS };
