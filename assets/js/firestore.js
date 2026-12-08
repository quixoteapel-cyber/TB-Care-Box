/**
 * firestore.js — Semua operasi CRUD & query terpusat
 * Skema mengikuti collection Firestore yang sudah ada.
 */
import {
  collection, doc, getDoc, getDocs, addDoc, setDoc, updateDoc, deleteDoc,
  query, where, orderBy, limit, onSnapshot, serverTimestamp,
  Timestamp
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { db } from "./firebase.js";

// ==================== PATIENTS ====================
export const Patients = {
  async list() {
    const snap = await getDocs(query(collection(db, "patients"), orderBy("patient_id")));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },
  async get(id) {
    const snap = await getDoc(doc(db, "patients", id));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  },
  async findByUid(uid) {
    const snap = await getDocs(query(collection(db, "patients"), where("rfid_uid", "==", uid)));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },
  async create(data) {
    return addDoc(collection(db, "patients"), {
      ...data,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp()
    });
  },
  async update(id, data) {
    return updateDoc(doc(db, "patients", id), {
      ...data,
      updated_at: serverTimestamp()
    });
  },
  async deactivate(id) {
    return updateDoc(doc(db, "patients", id), {
      is_active: false,
      updated_at: serverTimestamp()
    });
  },
  watch(cb) {
    const q = query(collection(db, "patients"), orderBy("patient_id"));
    return onSnapshot(q, snap => {
      cb(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
  }
};

// ==================== SCHEDULES ====================
export const Schedules = {
  async list() {
    const snap = await getDocs(query(collection(db, "schedules"), orderBy("medication_time")));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },
  async byPatient(patient_id) {
    const snap = await getDocs(query(
      collection(db, "schedules"),
      where("patient_id", "==", patient_id)
    ));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },
  async create(data) {
    return addDoc(collection(db, "schedules"), {
      ...data,
      created_at: serverTimestamp(),
      updated_at: serverTimestamp()
    });
  },
  async update(id, data) {
    return updateDoc(doc(db, "schedules", id), {
      ...data,
      updated_at: serverTimestamp()
    });
  },
  async toggle(id, is_active) {
    return updateDoc(doc(db, "schedules", id), {
      is_active,
      updated_at: serverTimestamp()
    });
  },
  watch(cb) {
    const q = query(collection(db, "schedules"), orderBy("medication_time"));
    return onSnapshot(q, snap => {
      cb(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
  }
};

// ==================== ACCESS LOGS ====================
export const AccessLogs = {
  async list({ limitCount = 200 } = {}) {
    const snap = await getDocs(query(
      collection(db, "access_logs"),
      orderBy("timestamp", "desc"),
      limit(limitCount)
    ));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },
  async byPatient(patient_id, limitCount = 100) {
    const snap = await getDocs(query(
      collection(db, "access_logs"),
      where("patient_id", "==", patient_id),
      orderBy("timestamp", "desc"),
      limit(limitCount)
    ));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },
  watchRecent(cb, limitCount = 100) {
    const q = query(
      collection(db, "access_logs"),
      orderBy("timestamp", "desc"),
      limit(limitCount)
    );
    return onSnapshot(q, snap => {
      cb(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
  }
};

// ==================== THERAPY RECORDS ====================
export const TherapyRecords = {
  async list({ limitCount = 200 } = {}) {
    const snap = await getDocs(query(
      collection(db, "therapy_records"),
      orderBy("recorded_at", "desc"),
      limit(limitCount)
    ));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },
  async byPatient(patient_id) {
    const snap = await getDocs(query(
      collection(db, "therapy_records"),
      where("patient_id", "==", patient_id),
      orderBy("recorded_at", "desc")
    ));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },
  async create(data) {
    return addDoc(collection(db, "therapy_records"), {
      ...data,
      recorded_at: serverTimestamp()
    });
  }
};

// ==================== DEVICES ====================
export const Devices = {
  async list() {
    const snap = await getDocs(collection(db, "devices"));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },
  async get(id) {
    const snap = await getDoc(doc(db, "devices", id));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  },
  async update(id, data) {
    return updateDoc(doc(db, "devices", id), data);
  },
  watch(cb) {
    return onSnapshot(collection(db, "devices"), snap => {
      cb(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
  }
};

// ==================== USERS ====================
export const Users = {
  async list() {
    const snap = await getDocs(collection(db, "users"));
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  },
  async get(uid) {
    const snap = await getDoc(doc(db, "users", uid));
    return snap.exists() ? { id: snap.id, ...snap.data() } : null;
  },
  async update(uid, data) {
    return updateDoc(doc(db, "users", uid), data);
  }
};

// ==================== HELPERS ====================
export function toDate(ts) {
  if (!ts) return null;
  if (ts.toDate) return ts.toDate();
  if (ts instanceof Date) return ts;
  if (typeof ts === "number") return new Date(ts);
  return new Date(ts);
}

export function serverTs() {
  return serverTimestamp();
}

export { Timestamp };
