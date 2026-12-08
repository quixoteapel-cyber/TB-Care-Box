/**
 * auth.js — Login state, role guard, current user
 * Role diambil dari Firestore users/{uid}, BUKAN dari localStorage.
 */
import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import {
  doc, getDoc
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { auth, db } from "./firebase.js";

let _user = null;   // { uid, email, name, role, is_active }

export function getCurrentUser() {
  return _user;
}

export function hasRole(role) {
  return _user && _user.role === role;
}

export function isAdmin() {
  return hasRole("admin");
}

/**
 * Pantau auth state, ambil user doc dari Firestore, panggil callback
 * @param {(user|null, err|null) => void} cb
 */
export function watchAuth(cb) {
  return onAuthStateChanged(auth, async (fbUser) => {
    if (!fbUser) {
      _user = null;
      cb(null, null);
      return;
    }
    try {
      const ref = doc(db, "users", fbUser.uid);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        _user = { uid: fbUser.uid, email: fbUser.email, role: null, is_active: false };
        cb(_user, "no_doc");
        return;
      }
      const data = snap.data();
      if (data.is_active === false) {
        _user = { uid: fbUser.uid, email: fbUser.email, ...data };
        cb(_user, "inactive");
        return;
      }
      _user = {
        uid: fbUser.uid,
        email: fbUser.email,
        name: data.name || fbUser.email,
        role: data.role || null,
        is_active: true
      };
      cb(_user, null);
    } catch (err) {
      console.error("[auth] fetch user doc failed", err);
      cb(null, "firestore_error");
    }
  });
}

export async function logout() {
  await signOut(auth);
  window.location.href = "login.html";
}
