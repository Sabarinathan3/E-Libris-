// Import the functions you need from the Firebase SDKs
import { initializeApp } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-auth.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-analytics.js"; // Import getAnalytics
import { getFirestore } from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyA-leBLBL3mU2Nvip1_CWE_foOJNbtL-vM",
  authDomain: "librarymanagement-5602c.firebaseapp.com",
  projectId: "librarymanagement-5602c",
  storageBucket: "librarymanagement-5602c.firebasestorage.app",
  messagingSenderId: "298675080518",
  appId: "1:298675080518:web:9d8408421ea69685d96947",
  measurementId: "G-HCREVNVK27"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app); // Export auth instance
export const db = getFirestore(app); // Export Firestore instance

// Initialize Firebase Analytics
const analytics = getAnalytics(app); // Initialize analytics