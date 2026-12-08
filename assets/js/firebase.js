/**
 * firebase.js — Inisialisasi Firebase modular SDK v10
 * 
 * File ini meng-export instance Firebase yang sudah diinisialisasi:
 *   - firebaseApp : instance aplikasi
 *   - auth        : Firebase Authentication
 *   - db          : Cloud Firestore
 * 
 * Dipakai oleh: auth.js, firestore.js, pages/*, components/*
 */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth }       from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { getFirestore }  from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { firebaseConfig } from "./config.js";

// Inisialisasi Firebase
export const firebaseApp = initializeApp(firebaseConfig);

// Export services
export const auth = getAuth(firebaseApp);
export const db   = getFirestore(firebaseApp);

// Set bahasa Indonesia untuk error message auth (opsional)
auth.languageCode = "id";

// Log untuk debugging
console.log("[firebase] initialized for project:", firebaseConfig.projectId);
