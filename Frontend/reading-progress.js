// reading-progress.js
import { auth, db } from './firebase-config.js';
import {
  doc, getDoc, setDoc, serverTimestamp,
  collection, query, where, getDocs
} from "https://www.gstatic.com/firebasejs/9.6.1/firebase-firestore.js";

// Debounce helper
function debounce(fn, wait = 1200) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

// Firestore doc ref helper
function progressDocRef(userId, bookId) {
  return doc(db, `users/${userId}/readingProgress/${bookId}`);
}

// Save progress (debounced)
async function saveProgressOnce({ userId, bookId, currentPage, totalPages, format = 'pdf' }) {
  if (!userId || !bookId || !totalPages) return;
  const percentage = Math.min(100, Math.max(0, Math.round((currentPage / totalPages) * 100)));
  await setDoc(progressDocRef(userId, bookId), {
    currentPage,
    totalPages,
    percentage,
    format,
    lastUpdated: serverTimestamp()
  }, { merge: true });
}

export const saveProgress = debounce(saveProgressOnce, 1200);

// Load saved progress
export async function loadProgress(bookId) {
  const user = auth.currentUser;
  if (!user) return null;
  const snap = await getDoc(progressDocRef(user.uid, bookId));
  return snap.exists() ? snap.data() : null;
}

// Hook for PDF.js inside an iframe (standard viewer.html)
export function bindPdfJsProgress({ iframe, bookId }) {
  const user = auth.currentUser;
  if (!user || !iframe?.contentWindow) return;

  const win = iframe.contentWindow;

  // Wait for PDF.js viewer to be ready
  function onViewerReady() {
    const app = win.PDFViewerApplication;
    if (!app?.eventBus) {
      setTimeout(onViewerReady, 300);
      return;
    }

    // Resume from saved progress if available
    loadProgress(bookId).then((data) => {
      if (data?.currentPage && app.page !== data.currentPage) {
        app.page = data.currentPage;
      }
    });

    // Read total pages when initialized
    let totalPages = 0;
    app.eventBus.on('pagesinitialized', () => {
      totalPages = app.pagesCount || 0;
    });

    // Save on page changes (debounced)
    app.eventBus.on('pagechanging', (evt) => {
      if (!totalPages) totalPages = app.pagesCount || 0;
      const currentPage = evt.pageNumber || app.page || 1;
      saveProgress({ userId: user.uid, bookId, currentPage, totalPages, format: 'pdf' });
    });
  }

  // Start check
  onViewerReady();
}

// Hook for EPUB.js rendition instance
export function bindEpubJsProgress({ rendition, bookId, book }) {
  const user = auth.currentUser;
  if (!user || !rendition || !book) return;

  let totalLocations = 0;

  // Generate locations if not already
  (async () => {
    try {
      // If you already pre-compute locations, you can skip this
      await book.ready;
      if (!book.locations?.length()) {
        await book.locations.generate(1000); // resolution granularity
      }
      totalLocations = book.locations.length() || 0;

      // Resume location
      const data = await loadProgress(bookId);
      if (data?.currentPage && totalLocations > 0) {
        // currentPage represents location index here
        rendition.display(book.locations.cfiFromLocation(data.currentPage));
      }
    } catch (_) {}
  })();

  rendition.on('relocated', (location) => {
    if (!totalLocations) totalLocations = book.locations.length() || 0;
    const currentLocationIndex = book.locations.locationFromCfi(location?.start?.cfi) || 0;
    // Store currentPage as location index for EPUBs
    saveProgress({
      userId: user.uid,
      bookId,
      currentPage: currentLocationIndex,
      totalPages: totalLocations,
      format: 'epub'
    });
  });
}

// Fetch all progress for current user (for dashboard)
export async function getMyProgressMap() {
  const user = auth.currentUser;
  if (!user) return new Map();
  const q = query(collection(db, `users/${user.uid}/readingProgress`));
  const snap = await getDocs(q);
  const map = new Map();
  snap.forEach(d => map.set(d.id, d.data())); // key = bookId
  return map;
}