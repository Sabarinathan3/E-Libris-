// Import the 'auth' object from firebase-config.js
// This is the ONLY place 'auth' should be declared. Do not redeclare it later in the file.
import { auth } from './firebase-config.js';

// Import specific Firebase Auth functions for v9 modular SDK
import { 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword, 
    signOut, 
    onAuthStateChanged 
} from "https://www.gstatic.com/firebasejs/9.6.1/firebase-auth.js";


document.addEventListener('DOMContentLoaded', () => {
    // --- DOM Elements ---
    const navUserLoginBtn = document.getElementById('nav-user-login-btn');
    const navAdminLoginBtn = document.getElementById('nav-admin-login-btn');
    const navGetStartedBtn = document.getElementById('nav-get-started-btn');
    const navLogoutBtn = document.getElementById('nav-logout-btn');
    const userProfileMenu = document.getElementById('user-profile-menu');
    const userMenuBtn = document.getElementById('user-menu-btn');
    const userDisplayName = document.getElementById('user-display-name');
    const userDropdown = document.getElementById('user-dropdown');
    const adminDropdown = document.getElementById('admin-dropdown');
    const adminDashboardBtn = document.getElementById('admin-dashboard-btn');
    const librarianDashboardBtn = document.getElementById('librarian-dashboard-btn');
    const viewBorrowedBooksBtn = document.getElementById('view-borrowed-books-btn');
    const readingProgressBtn = document.getElementById('reading-progress-btn');
    // const createAdminBtn = document.getElementById('create-admin-btn'); // Removed as per requirements

    const loginModal = document.getElementById('login-modal');
    const adminLoginModal = document.getElementById('admin-login-modal');
    const registerModal = document.getElementById('register-modal');
    const borrowedBooksModal = document.getElementById('borrowed-books-modal');
    const adminDashboardModal = document.getElementById('admin-dashboard-modal');
    const createAdminModal = document.getElementById('create-admin-modal');
    const modalCloseBtns = document.querySelectorAll('.modal-close-btn');

    const loginForm = document.getElementById('login-form');
    const loginEmailInput = document.getElementById('login-email');
    const loginPasswordInput = document.getElementById('login-password');
    const loginErrorMessage = document.getElementById('login-error-message');
    const switchToRegisterBtn = document.getElementById('switch-to-register');

    const adminLoginForm = document.getElementById('admin-login-form');
    const adminLoginEmailInput = document.getElementById('admin-login-email');
    const adminLoginPasswordInput = document.getElementById('admin-login-password');
    const adminLoginErrorMessage = document.getElementById('admin-login-error-message');
    const createAdminAccountBtn = document.getElementById('create-admin-account-btn');

    const registerForm = document.getElementById('register-form');
    const registerNameInput = document.getElementById('register-name');
    const registerEmailInput = document.getElementById('register-email'); 
    const registerPasswordInput = document.getElementById('register-password');
    const registerErrorMessage = document.getElementById('register-error-message');
    const switchToLoginBtn = document.getElementById('switch-to-login');

    const bookListSection = document.getElementById('book-list');
    const searchInput = document.getElementById('search-input');
    const genreFilter = document.getElementById('genre-filter');
    const applyFiltersBtn = document.getElementById('apply-filters-btn');
    const loadingBooksMessage = document.getElementById('loading-books-message');
    const noBooksMessage = document.getElementById('no-books-message');
    const loadingOverlay = document.getElementById('loading-overlay');

    const borrowedBooksList = document.getElementById('borrowed-books-list');
    const noBorrowedBooksMessage = document.getElementById('no-borrowed-books-message');

    // Search Source Elements
    const toggleSearchSourceBtn = document.getElementById('toggle-search-source-btn');
    const currentSearchSourceSpan = document.getElementById('current-search-source');

    // Recommendation Section Elements
    const recommendedBooksSection = document.getElementById('recommended-books-section');
    const recommendedBookList = document.getElementById('recommended-book-list');
    const loadingRecommendationsMessage = document.getElementById('loading-recommendations-message');
    const noRecommendationsMessage = document.getElementById('no-recommendations-message');

    // Audiobook Player Modal Elements
    const audiobookPlayerModal = document.getElementById('audiobook-player-modal');
    const audiobookTitle = document.getElementById('audiobook-title');
    const audiobookAuthor = document.getElementById('audiobook-author');
    const audioPlayer = document.getElementById('audio-player');
    const audioRewindBtn = document.getElementById('audio-rewind-btn');
    const audioForwardBtn = document.getElementById('audio-forward-btn');

    // E-book Reader Modal Elements
    const ebookReaderModal = document.getElementById('ebook-reader-modal');
    const ebookTitle = document.getElementById('ebook-title');
    const ebookAuthor = document.getElementById('ebook-author');
    const ebookContentViewer = document.getElementById('ebook-content-viewer');
    const pdfViewerIframe = document.getElementById('pdf-viewer-iframe');
    const textViewerDiv = document.getElementById('text-viewer-div');
    const readingModeSettingsBtn = document.getElementById('reading-mode-settings-btn');
    const markAsReadBtn = document.getElementById('mark-as-read-btn');

    // Hero Section Buttons
    const heroSection = document.querySelector('section.relative'); // Select the hero section
    const startReadingBtn = heroSection ? heroSection.querySelector('.bg-orange-500') : null; 
    const browseLibraryBtn = heroSection ? heroSection.querySelector('.bg-white') : null;


    // --- Configuration ---
    const API_BASE_URL = 'http://localhost:3000'; 

    let currentSearchSource = 'internal'; // 'internal' or 'google-books'
    let currentUserRole = null; // To store the user's role

    // --- Utility Functions ---

    function showLoadingOverlay() {
        loadingOverlay.classList.remove('hidden');
    }

    function hideLoadingOverlay() {
        loadingOverlay.classList.add('hidden');
    }

    function showModal(modalElement) {
        modalElement.classList.remove('hidden');
    }

    function hideModal(modalElement) {
        modalElement.classList.add('hidden');
        // Clear form fields and error messages when modal is hidden
        if (modalElement === loginModal) {
            loginForm.reset();
            loginErrorMessage.classList.add('hidden');
        } else if (modalElement === registerModal) {
            registerForm.reset();
            registerErrorMessage.classList.add('hidden');
        } else if (modalElement === audiobookPlayerModal) {
            audioPlayer.pause(); // Pause audio when closing modal
            audioPlayer.currentTime = 0; // Reset playback
        }
    }

    // --- Authentication & User Management ---

    // Listen for Firebase Auth state changes (using v9 syntax)
    onAuthStateChanged(auth, async (user) => { // 'auth' is passed as the first argument
        if (user) {
            // User is signed in
            navUserLoginBtn.classList.add('hidden');
            navAdminLoginBtn.classList.add('hidden');
            navGetStartedBtn.classList.add('hidden');
            userProfileMenu.classList.remove('hidden');
            // Show user name with role indicator
            const roleText = currentUserRole === 'admin' ? ' (Admin)' : 
                           currentUserRole === 'librarian' ? ' (Librarian)' : ' (User)';
            userDisplayName.textContent = (user.displayName || user.email) + roleText;
            
            // Show appropriate dropdown based on user role
            if (currentUserRole === 'admin') {
                adminDropdown.classList.remove('hidden');
                userDropdown.classList.add('hidden');
            } else {
                userDropdown.classList.remove('hidden');
                adminDropdown.classList.add('hidden');
            }

            // Fetch user role from backend
            try {
                const idToken = await user.getIdToken();
                const response = await fetch(`${API_BASE_URL}/api/user/profile`, {
                    headers: { 'Authorization': `Bearer ${idToken}` }
                });
                if (response.ok) {
                    const userData = await response.json();
                    currentUserRole = userData.role; // Store the role
                    console.log('User role:', currentUserRole); // Debug log
                    
                    if (currentUserRole === 'admin') {
                        // Admin user - show admin features
                        adminDashboardBtn.classList.remove('hidden');
                        librarianDashboardBtn.classList.remove('hidden');
                        // createAdminBtn.classList.add('hidden'); // Removed as per requirements
                        console.log('Admin dashboard button shown');
                    } else if (currentUserRole === 'librarian') {
                        // Librarian user - show librarian features
                        librarianDashboardBtn.classList.remove('hidden');
                        adminDashboardBtn.classList.add('hidden');
                        // createAdminBtn.classList.add('hidden'); // Removed as per requirements
                        console.log('Librarian dashboard button shown');
                    } else {
                        // Regular user - show limited features
                        adminDashboardBtn.classList.add('hidden');
                        librarianDashboardBtn.classList.add('hidden');
                        // createAdminBtn.classList.remove('hidden'); // Removed as per requirements
                        console.log('Regular user - no admin buttons shown');
                    }
                } else if (response.status === 404) { // Handle 404 specifically for missing profile
                    console.warn('User profile not found in Firestore. Assuming default "student" role for now. Please ensure profile creation on registration.');
                    currentUserRole = 'student'; // Default to student if profile not found
                    adminDashboardBtn.classList.add('hidden');
                    librarianDashboardBtn.classList.add('hidden');
                                            // createAdminBtn.classList.remove('hidden'); // Removed as per requirements
                }
                else {
                    console.error('Failed to fetch user role:', await response.text());
                    currentUserRole = null;
                }
            } catch (error) {
                console.error('Error fetching user role:', error);
                currentUserRole = null;
            }
            
            fetchRecommendations(); // Fetch recommendations when user logs in
            recommendedBooksSection.classList.remove('hidden'); // Show recommendations section
            
            // Auto-redirect admin users to admin dashboard
            if (currentUserRole === 'admin') {
                setTimeout(() => {
                    showModal(adminDashboardModal);
                    loadAdminDashboard();
                }, 1000); // Small delay to show login success
            }

            // Fetch user's borrowing status
            fetchBorrowingStatus();

        } else {
            // User is signed out
            navUserLoginBtn.classList.remove('hidden');
            navAdminLoginBtn.classList.remove('hidden');
            navGetStartedBtn.classList.remove('hidden');
            userProfileMenu.classList.add('hidden');
            userDropdown.classList.add('hidden'); // Hide dropdown if open
            adminDropdown.classList.add('hidden'); // Hide admin dropdown if open
            adminDashboardBtn.classList.add('hidden');
            librarianDashboardBtn.classList.add('hidden');
            currentUserRole = null; // Clear role
            recommendedBooksSection.classList.add('hidden'); // Hide recommendations section
        }
        fetchBooks(); // Always refresh books based on auth state (e.g., borrow button visibility)
    });

    // Handle Login Form Submission (using v9 syntax)
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        showLoadingOverlay();
        const email = loginEmailInput.value;
        const password = loginPasswordInput.value;

        try {
            await signInWithEmailAndPassword(auth, email, password); // Corrected v9 call
            hideModal(loginModal);
            // alert('Logged in successfully!'); // Use custom modal for alerts in a real app
        } catch (error) {
            console.error('Login error:', error);
            loginErrorMessage.textContent = error.message;
            loginErrorMessage.classList.remove('hidden');
        } finally {
            hideLoadingOverlay();
        }
    });

    // Handle Admin Login Form Submission
    adminLoginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        showLoadingOverlay();
        const email = adminLoginEmailInput.value;
        const password = adminLoginPasswordInput.value;

        try {
            await signInWithEmailAndPassword(auth, email, password);
            hideModal(adminLoginModal);
            
            // Check if user is actually an admin
            const idToken = await auth.currentUser?.getIdToken();
            if (idToken) {
                const response = await fetch(`${API_BASE_URL}/api/user/profile`, {
                    headers: { 'Authorization': `Bearer ${idToken}` }
                });
                
                if (response.ok) {
                    const userData = await response.json();
                    if (userData.role === 'admin') {
                        // Redirect to admin dashboard
                        showModal(adminDashboardModal);
                        loadAdminDashboard();
                    } else {
                        // Not an admin, show error and sign out
                        await signOut(auth);
                        alert('Access denied. This account does not have admin privileges.');
                    }
                } else {
                    // Profile not found, sign out
                    await signOut(auth);
                    alert('Access denied. Admin profile not found.');
                }
            }
        } catch (error) {
            console.error('Admin login error:', error);
            adminLoginErrorMessage.textContent = error.message;
            adminLoginErrorMessage.classList.remove('hidden');
        } finally {
            hideLoadingOverlay();
        }
    });

    // Handle Registration Form Submission (using v9 syntax)
    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        showLoadingOverlay();
        const name = registerNameInput.value;
        const email = registerEmailInput.value;
        const password = registerPasswordInput.value;

        try {
            const userCredential = await createUserWithEmailAndPassword(auth, email, password); // Corrected v9 call
            await userCredential.user.updateProfile({ displayName: name });

            // Store user role in Firestore (default to 'student')
            const idToken = await userCredential.user.getIdToken();
            const response = await fetch(`${API_BASE_URL}/api/register-user-profile`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${idToken}`
                },
                body: JSON.stringify({ name: name, email: email, role: 'student' }) // Default role
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.message || 'Failed to save user profile.');
            }

            hideModal(registerModal);
            // alert('Registration successful! You are now logged in.'); // Use custom modal for alerts
        } catch (error) {
            console.error('Registration error:', error);
            registerErrorMessage.textContent = error.message;
            registerErrorMessage.classList.remove('hidden');
        } finally {
            hideLoadingOverlay();
        }
    });

    // Handle Logout (using v9 syntax)
    navLogoutBtn.addEventListener('click', async () => {
        showLoadingOverlay();
        try {
            await signOut(auth); // Corrected v9 call
            // alert('Logged out successfully.'); // Use custom modal for alerts
        } catch (error) {
            console.error('Logout error:', error);
            alert('Failed to logout: ' + error.message);
        } finally {
            hideLoadingOverlay();
        }
    });

    // --- Modals & UI Interactions ---

    navUserLoginBtn.addEventListener('click', () => showModal(loginModal));
    navAdminLoginBtn.addEventListener('click', () => showModal(adminLoginModal));
    navGetStartedBtn.addEventListener('click', () => showModal(registerModal));

    switchToRegisterBtn.addEventListener('click', () => {
        hideModal(loginModal);
        showModal(registerModal);
    });

    switchToLoginBtn.addEventListener('click', () => {
        hideModal(registerModal);
        showModal(loginModal);
    });

    // createAdminAccountBtn.addEventListener('click', () => {
    //     hideModal(adminLoginModal);
    //     showModal(createAdminModal);
    // }); // Removed as per requirements

    modalCloseBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
            hideModal(e.target.closest('.modal'));
        });
    });

    // Toggle user dropdown menu
    userMenuBtn.addEventListener('click', () => {
        userDropdown.classList.toggle('hidden');
    });

    // Close dropdown if clicked outside
    window.addEventListener('click', (e) => {
        if (!userProfileMenu.contains(e.target) && !userDropdown.classList.contains('hidden')) {
            userDropdown.classList.add('hidden');
        }
    });


    // --- Book Display & Search ---

    // Function to create a book card element
    const createBookCard = (book) => {
        const card = document.createElement('div');
        card.className = 'book-card';

        const isLibrarianOrAdmin = currentUserRole === 'librarian' || currentUserRole === 'admin';
        const isGoogleBook = book.source === 'google-books';
        const isAudiobook = book.mediaTag === 'Audiobook';

        let ctaButtonsHtml = '';
        if (isGoogleBook) {
            // For Google Books, show borrow/return options for users
            if (auth.currentUser) {
                if (book.isBorrowed) {
                    // Book is already borrowed - show return option
                    ctaButtonsHtml += `
                        <button class="return-google-book-btn bg-red-500 hover:bg-red-600 text-white" data-reading-list-id="${book.readingListId}" data-title="${book.title}">
                            <i class="fas fa-undo mr-2"></i> Return
                        </button>
                    `;
                } else {
                    // Book is available - show borrow option
                    ctaButtonsHtml += `
                        <button class="borrow-google-book-btn bg-blue-500 hover:bg-blue-600 text-white" data-book-data='${JSON.stringify(book)}'>
                            <i class="fas fa-book-reader mr-2"></i> Borrow
                        </button>
                    `;
                }
                
                // Show read button if content is available
                if (book.bookContent || book.contentUrl) {
                    ctaButtonsHtml += `
                        <button class="read-google-book-btn bg-green-500 hover:bg-green-600 text-white" data-book-id="${book.id}" data-title="${book.title}" data-author="${book.author}" data-content="${encodeURIComponent(book.bookContent || '')}" data-content-url="${book.contentUrl || ''}">
                            <i class="fas fa-book-open mr-2"></i> Read Now
                        </button>
                    `;
                }
            } else {
                ctaButtonsHtml += `
                    <button class="bg-gray-400 text-white cursor-not-allowed" disabled>
                        Log in to Borrow
                    </button>
                `;
            }
            
            // Librarians/admins can still add Google Books to the library
            if (isLibrarianOrAdmin) {
                ctaButtonsHtml += `
                    <button class="add-to-library-btn bg-green-500 hover:bg-green-600 text-white" data-book-data='${JSON.stringify(book)}'>
                        <i class="fas fa-plus-circle mr-2"></i> Add to Library
                    </button>
                `;
            }

        } else {
            // Internal library books can be borrowed/listened/read
            ctaButtonsHtml = `
                <button class="borrow-btn bg-orange-500 hover:bg-orange-600 text-white" data-book-id="${book.id}" ${!book.isAvailable || !auth.currentUser ? 'disabled' : ''}>
                    <i class="fas fa-book-reader mr-2"></i> Borrow
                </button>
                ${isAudiobook ? `
                    <button class="listen-btn bg-gray-200 hover:bg-gray-300 text-gray-900" data-book-id="${book.id}" data-audio-url="${book.audioUrl || ''}" data-title="${book.title}" data-author="${book.author}" ${!auth.currentUser ? 'disabled' : ''}>
                        <i class="fas fa-headphones mr-2"></i> Listen Now
                    </button>
                ` : `
                    <button class="read-btn bg-gray-200 hover:bg-gray-300 text-gray-900" data-book-id="${book.id}" data-pdf-url="${book.pdfPreviewUrl || ''}" data-title="${book.title}" data-author="${book.author}" ${!auth.currentUser ? 'disabled' : ''}>
                        <i class="fas fa-book-open mr-2"></i> Read Now
                    </button>
                `}
            `;
        }

        card.innerHTML = `
            <img src="${book.coverImageUrl || 'https://placehold.co/250x350/E0E0E0/333333?text=No+Cover'}" alt="${book.title}" onerror="this.onerror=null;this.src='https://placehold.co/250x350/E0E0E0/333333?text=No+Cover';">
            <div class="book-card-content">
                <div class="meta-tags">
                    <span class="tag media-tag">${book.mediaTag || 'E-book'}</span>
                    <span class="tag genre-tag">${book.genre || 'General'}</span>
                </div>
                <h3>${book.title}</h3>
                <p class="author">by ${book.author}</p>
                <div class="rating">
                    <span class="stars">${'⭐'.repeat(Math.round(book.rating || 0))}</span>
                    ${book.rating ? `(${book.rating.toFixed(1)})` : ''}
                </div>
                <p class="estimated-time">${book.estimatedTime || 'N/A'}</p>
                <p class="availability-status ${book.isAvailable && !isGoogleBook ? 'available' : (isGoogleBook ? 'google-book' : 'borrowed')}">
                    ${isGoogleBook ? 'External Source' : (book.isAvailable ? 'Available' : 'Currently Borrowed')}
                </p>
                <div class="cta-buttons">
                    ${ctaButtonsHtml}
                </div>
            </div>
        `;
        return card;
    };

    // Function to fetch and display books from the backend or Google Books
    const fetchBooks = async () => {
        loadingBooksMessage.classList.remove('hidden');
        noBooksMessage.classList.add('hidden');
        bookListSection.innerHTML = ''; // Clear existing books

        const searchTerm = searchInput.value;
        const genre = genreFilter.value;
        let url = '';
        let filters = {};

        if (currentSearchSource === 'internal') {
            url = `${API_BASE_URL}/api/books`;
            filters = { title: searchTerm, author: searchTerm, category: genre };
        } else { // google-books
            if (!searchTerm) {
                loadingBooksMessage.classList.add('hidden');
                noBooksMessage.classList.remove('hidden');
                noBooksMessage.textContent = 'Please enter a search term for Google Books.';
                return;
            }
            url = `${API_BASE_URL}/api/google-books-search`;
            filters = { q: searchTerm };
        }

        const queryParams = new URLSearchParams(filters).toString();
        const fullUrl = `${url}${queryParams ? `?${queryParams}` : ''}`;

        try {
            const response = await fetch(fullUrl);
            const books = await response.json();

            if (books.length === 0) {
                noBooksMessage.classList.remove('hidden');
                noBooksMessage.textContent = 'No books found.';
            } else {
                // If fetching Google Books and user is logged in, check which ones are already borrowed
                if (currentSearchSource === 'google-books' && auth.currentUser) {
                    const enhancedBooks = await enhanceGoogleBooksWithUserStatus(books);
                    enhancedBooks.forEach(book => {
                        const bookCard = createBookCard(book);
                        bookListSection.appendChild(bookCard);
                    });
                } else {
                    books.forEach(book => {
                        const bookCard = createBookCard(book);
                        bookListSection.appendChild(bookCard);
                    });
                }
            }
        } catch (error) {
            console.error('Error fetching books:', error);
            alert('Failed to load books. Please try again later.'); // Use custom modal
        } finally {
            loadingBooksMessage.classList.add('hidden');
        }
    };

    // Function to enhance Google Books with user's borrowing status
    const enhanceGoogleBooksWithUserStatus = async (books) => {
        try {
            const idToken = await auth.currentUser.getIdToken();
            const response = await fetch(`${API_BASE_URL}/api/user/reading-list`, {
                headers: { 'Authorization': `Bearer ${idToken}` }
            });

            if (response.ok) {
                const userReadingList = await response.json();
                
                return books.map(book => {
                    const borrowedBook = userReadingList.find(borrowed => 
                        borrowed.googleBookId === book.id
                    );
                    
                    if (borrowedBook) {
                        return {
                            ...book,
                            isBorrowed: true,
                            readingListId: borrowedBook.id,
                            readingProgress: borrowedBook.readingProgress || 0,
                            status: borrowedBook.status || 'borrowed'
                        };
                    } else {
                        return {
                            ...book,
                            isBorrowed: false,
                            readingListId: null,
                            readingProgress: 0,
                            status: 'available'
                        };
                    }
                });
            }
        } catch (error) {
            console.error('Error fetching user reading list:', error);
        }
        
        // Return books with default status if error occurs
        return books.map(book => ({
            ...book,
            isBorrowed: false,
            readingListId: null,
            readingProgress: 0,
            status: 'available'
        }));
    };

    // Apply filters button listener
    applyFiltersBtn.addEventListener('click', () => {
        fetchBooks(); // Re-fetch based on current search source and filters
    });

    // Toggle Search Source
    toggleSearchSourceBtn.addEventListener('click', () => {
        if (currentSearchSource === 'internal') {
            currentSearchSource = 'google-books';
            currentSearchSourceSpan.textContent = 'Google Books';
            genreFilter.classList.add('hidden'); // Genre filter not directly applicable to Google Books API proxy
            searchInput.placeholder = 'Search Google Books...';
        } else {
            currentSearchSource = 'internal';
            currentSearchSourceSpan.textContent = 'Internal Library';
            genreFilter.classList.remove('hidden');
            searchInput.placeholder = 'Search by title, author...';
        }
        fetchBooks(); // Re-fetch books with new source
    });


    // --- Book Borrowing/Returning & Adding Google Books ---

    bookListSection.addEventListener('click', async (e) => {
        if (e.target.classList.contains('borrow-btn')) {
            const bookId = e.target.dataset.bookId;
            const user = auth.currentUser;

            if (!user) {
                alert('Please log in to borrow a book.');
                showModal(loginModal);
                return;
            }

            showLoadingOverlay();
            try {
                const idToken = await user.getIdToken();
                const response = await fetch(`${API_BASE_URL}/api/issue/${bookId}`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${idToken}`
                    }
                });

                if (response.ok) {
                    alert('Book borrowed successfully!'); // Use custom modal
                    fetchBooks(); // Refresh the list to update availability
                } else {
                    const errorData = await response.json();
                    alert(`Failed to borrow book: ${errorData.message || response.statusText}`);
                }
            } catch (error) {
                console.error('Error borrowing book:', error);
                alert('An error occurred while borrowing. Please try again.');
            } finally {
                hideLoadingOverlay();
            }
        } else if (e.target.classList.contains('borrow-google-book-btn')) {
            const bookDataStr = e.target.dataset.bookData;
            const bookData = JSON.parse(bookDataStr);
            const user = auth.currentUser;

            if (!user) {
                alert('Please log in to borrow Google Books.');
                showModal(loginModal);
                return;
            }

            showLoadingOverlay();
            try {
                const idToken = await user.getIdToken();
                const response = await fetch(`${API_BASE_URL}/api/user/borrow-google-book`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${idToken}`
                    },
                    body: JSON.stringify({
                        bookId: bookData.id,
                        title: bookData.title,
                        author: bookData.author,
                        genre: bookData.genre,
                        coverImageUrl: bookData.coverImageUrl,
                        bookContent: bookData.bookContent,
                        contentUrl: bookData.contentUrl,
                        source: bookData.source
                    })
                });

                if (response.ok) {
                    alert('Google Book added to your reading list successfully!');
                    // Refresh the book list to update button states
                    fetchBooks();
                } else {
                    const errorData = await response.json();
                    alert(`Failed to borrow Google Book: ${errorData.message || response.statusText}`);
                }
            } catch (error) {
                console.error('Error borrowing Google Book:', error);
                alert('An error occurred while borrowing the book. Please try again.');
            } finally {
                hideLoadingOverlay();
            }
        } else if (e.target.classList.contains('return-google-book-btn')) {
            const readingListId = e.target.dataset.readingListId;
            const bookTitle = e.target.dataset.title;
            const user = auth.currentUser;

            if (!user) {
                alert('Please log in to return Google Books.');
                showModal(loginModal);
                return;
            }

            if (confirm(`Are you sure you want to return "${bookTitle}" from your reading list?`)) {
                showLoadingOverlay();
                try {
                    const idToken = await user.getIdToken();
                    const response = await fetch(`${API_BASE_URL}/api/user/return-google-book`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${idToken}`
                        },
                        body: JSON.stringify({ readingListId })
                    });

                    if (response.ok) {
                        alert('Google Book returned successfully!');
                        // Refresh the book list to update button states
                        fetchBooks();
                    } else {
                        const errorData = await response.json();
                        alert(`Failed to return Google Book: ${errorData.message || response.statusText}`);
                    }
                } catch (error) {
                    console.error('Error returning Google Book:', error);
                    alert('An error occurred while returning the book. Please try again.');
                } finally {
                    hideLoadingOverlay();
                }
            }
        } else if (e.target.classList.contains('read-google-book-btn')) {
            const bookId = e.target.dataset.bookId;
            const title = e.target.dataset.title;
            const author = e.target.dataset.author;
            const content = decodeURIComponent(e.target.dataset.content);
            const contentUrl = e.target.dataset.contentUrl;
            const user = auth.currentUser;

            if (!user) {
                alert('Please log in to read Google Books.');
                showModal(loginModal);
                return;
            }

            // Show the book content in the ebook reader modal
            ebookTitle.textContent = title;
            ebookAuthor.textContent = `by ${author}`;
            
            if (content) {
                // Display the actual book content
                textViewerDiv.innerHTML = `
                    <div class="prose max-w-none">
                        <h3 class="text-2xl font-bold mb-4">${title}</h3>
                        <p class="text-lg mb-4">by ${author}</p>
                        <div class="border-t pt-4">
                            ${content.length > 1000 ? content.substring(0, 1000) + '...' : content}
                        </div>
                        ${content.length > 1000 ? '<p class="text-gray-500 mt-2">Content truncated for display. Full content available in Google Books.</p>' : ''}
                    </div>
                `;
                textViewerDiv.classList.remove('hidden');
                pdfViewerIframe.classList.add('hidden');
            } else if (contentUrl) {
                // Try to load from URL
                pdfViewerIframe.src = contentUrl;
                pdfViewerIframe.onload = () => {
                    textViewerDiv.classList.add('hidden');
                    pdfViewerIframe.classList.remove('hidden');
                };
                pdfViewerIframe.onerror = () => {
                    textViewerDiv.innerHTML = `
                        <div class="text-center text-gray-500">
                            <i class="fas fa-exclamation-triangle text-4xl mb-4"></i>
                            <p>Unable to load book content from Google Books.</p>
                            <p class="text-sm mt-2">This may be due to content restrictions or availability.</p>
                        </div>
                    `;
                    textViewerDiv.classList.remove('hidden');
                    pdfViewerIframe.classList.add('hidden');
                };
            } else {
                textViewerDiv.innerHTML = `
                    <div class="text-center text-gray-500">
                        <i class="fas fa-info-circle text-4xl mb-4"></i>
                        <p>No preview content available for this book.</p>
                        <p class="text-sm mt-2">You can still borrow it to add to your reading list.</p>
                    </div>
                `;
                textViewerDiv.classList.remove('hidden');
                pdfViewerIframe.classList.add('hidden');
            }

            ebookContentViewer.querySelector('p').classList.add('hidden');
            showModal(ebookReaderModal);
        } else if (e.target.classList.contains('add-to-library-btn')) {
            const bookDataStr = e.target.dataset.bookData;
            const bookData = JSON.parse(bookDataStr);
            const user = auth.currentUser;

            if (!user || !(currentUserRole === 'librarian' || currentUserRole === 'admin')) {
                alert('You must be logged in as a librarian or admin to add books to the library.');
                return;
            }

            showLoadingOverlay();
            try {
                const idToken = await user.getIdToken();
                const response = await fetch(`${API_BASE_URL}/api/books`, { // Use the existing POST /api/books route
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${idToken}`
                    },
                    body: JSON.stringify({
                        title: bookData.title,
                        author: bookData.author,
                        genre: bookData.genre,
                        rating: bookData.rating,
                        estimatedTime: bookData.estimatedTime,
                        mediaTag: bookData.mediaTag,
                        coverImageUrl: bookData.coverImageUrl,
                        pdfPreviewUrl: bookData.pdfPreviewUrl,
                        isAvailable: true // New books are available by default
                    })
                });

                if (response.ok) {
                    alert('Book added to internal library successfully!');
                    // Optionally switch back to internal search and refresh
                    currentSearchSource = 'internal';
                    currentSearchSourceSpan.textContent = 'Internal Library';
                    genreFilter.classList.remove('hidden');
                    searchInput.placeholder = 'Search by title, author...';
                    fetchBooks();
                } else {
                    const errorData = await response.json();
                    alert(`Failed to add book to library: ${errorData.message || response.statusText}`);
                }
            } catch (error) {
                console.error('Error adding book to library:', error);
                alert('An error occurred while adding the book. Please try again.');
            } finally {
                hideLoadingOverlay();
            }
        } else if (e.target.classList.contains('listen-btn')) { // Handle Listen Now button
            const bookId = e.target.dataset.bookId;
            const audioUrl = e.target.dataset.audioUrl;
            const title = e.target.dataset.title;
            const author = e.target.dataset.author;
            const user = auth.currentUser;

            if (!user) {
                alert('Please log in to listen to audiobooks.');
                showModal(loginModal);
                return;
            }

            if (audioUrl) {
                audiobookTitle.textContent = title;
                audiobookAuthor.textContent = `by ${author}`;
                audioPlayer.src = audioUrl;
                showModal(audiobookPlayerModal);
                audioPlayer.play();
            } else {
                alert('Audiobook content is not available for this book.');
            }
        } else if (e.target.classList.contains('read-btn')) { // Handle Read Now button
            const bookId = e.target.dataset.bookId;
            const pdfUrl = e.target.dataset.pdfUrl;
            const title = e.target.dataset.title;
            const author = e.target.dataset.author;
            const user = auth.currentUser;

            if (!user) {
                alert('Please log in to read e-books.');
                showModal(loginModal);
                return;
            }

            ebookTitle.textContent = title;
            ebookAuthor.textContent = `by ${author}`;
            pdfViewerIframe.classList.add('hidden');
            textViewerDiv.classList.add('hidden');
            ebookContentViewer.querySelector('p').classList.remove('hidden'); // Show loading text

            if (pdfUrl) {
                pdfViewerIframe.src = pdfUrl;
                pdfViewerIframe.onload = () => {
                    ebookContentViewer.querySelector('p').classList.add('hidden'); // Hide loading text
                    pdfViewerIframe.classList.remove('hidden');
                };
                pdfViewerIframe.onerror = () => {
                    ebookContentViewer.querySelector('p').textContent = 'Failed to load PDF preview.';
                    ebookContentViewer.querySelector('p').classList.remove('hidden');
                };
            } else {
                // Fallback for text content or no PDF
                textViewerDiv.textContent = `No PDF preview available. This is a placeholder for the book content of "${title}" by ${author}. In a full implementation, the actual book text would be loaded here.`;
                ebookContentViewer.querySelector('p').classList.add('hidden'); // Hide loading text
                textViewerDiv.classList.remove('hidden');
            }
            showModal(ebookReaderModal);
        }
    });

    // Audiobook Player Controls
    audioRewindBtn.addEventListener('click', () => {
        audioPlayer.currentTime = Math.max(0, audioPlayer.currentTime - 10);
    });

    audioForwardBtn.addEventListener('click', () => {
        audioPlayer.currentTime = Math.min(audioPlayer.duration, audioPlayer.currentTime + 10);
    });


    // --- User's Borrowed Books Section (Profile Management & Renewal) ---

    viewBorrowedBooksBtn.addEventListener('click', async () => {
        const user = auth.currentUser;
        if (!user) {
            alert('Please log in to view your borrowed books.');
            showModal(loginModal);
            return;
        }

        showLoadingOverlay();
        try {
            const idToken = await user.getIdToken();
            const response = await fetch(`${API_BASE_URL}/api/user/borrowed-books`, {
                headers: { 'Authorization': `Bearer ${idToken}` }
            });

            if (response.ok) {
                const borrowedBooks = await response.json();
                displayBorrowedBooks(borrowedBooks);
                showModal(borrowedBooksModal);
            } else {
                const errorData = await response.json();
                alert(`Failed to fetch borrowed books: ${errorData.message || response.statusText}`);
            }
        } catch (error) {
            console.error('Error fetching borrowed books:', error);
            alert('An error occurred while fetching your borrowed books. Please try again.');
            } finally {
                hideLoadingOverlay();
            }
        });

        function displayBorrowedBooks(issues) {
            borrowedBooksList.innerHTML = '';
            if (issues.length === 0) {
                noBorrowedBooksMessage.classList.remove('hidden');
            } else {
                noBorrowedBooksMessage.classList.add('hidden');
                
                const activeIssues = issues.filter(issue => !issue.returnDate);
                const returnedIssues = issues.filter(issue => issue.returnDate);

                // Display Active/Current Borrowed Books
                if (activeIssues.length > 0) {
                    const activeHeader = document.createElement('h3');
                    activeHeader.className = 'text-xl font-semibold text-gray-800 mb-2 mt-4';
                    activeHeader.textContent = 'Currently Borrowed';
                    borrowedBooksList.appendChild(activeHeader);

                    activeIssues.forEach(issue => {
                        const book = issue.bookDetails;
                        const listItem = document.createElement('div');
                        listItem.className = 'borrowed-book-item';
                        const dueDate = new Date(issue.dueDate);
                        const isOverdue = new Date() > dueDate;
                        const dueDateClass = isOverdue ? 'text-red-600 font-bold' : 'text-gray-600';

                        listItem.innerHTML = `
                            <img src="${book.coverImageUrl || 'https://placehold.co/80x100/E0E0E0/333333?text=Cover'}" alt="${book.title}" onerror="this.onerror=null;this.src='https://placehold.co/80x100/E0E0E0/333333?text=Cover';">
                            <div class="borrowed-book-details">
                                <h4>${book.title}</h4>
                                <p>by ${book.author}</p>
                                <p>Issued: ${new Date(issue.issueDate).toLocaleDateString()}</p>
                                <p class="${dueDateClass}">Due: ${dueDate.toLocaleDateString()} ${isOverdue ? '(Overdue)' : ''}</p>
                            </div>
                            <div class="flex flex-col space-y-2">
                                <button class="return-btn bg-blue-600 hover:bg-blue-700 text-white" data-issue-id="${issue.issueId}" data-book-id="${book.id}">Return</button>
                                <button class="renew-btn bg-green-600 hover:bg-green-700 text-white ${isOverdue ? 'opacity-50 cursor-not-allowed' : ''}" data-issue-id="${issue.issueId}" ${isOverdue ? 'disabled' : ''}>Renew</button>
                                ${book.mediaTag === 'Audiobook' ? `
                                    <button class="listen-btn bg-gray-200 hover:bg-gray-300 text-gray-900" data-book-id="${book.id}" data-audio-url="${book.audioUrl || ''}" data-title="${book.title}" data-author="${book.author}">
                                        <i class="fas fa-headphones mr-2"></i> Listen
                                    </button>
                                ` : `
                                    <button class="read-btn bg-gray-200 hover:bg-gray-300 text-gray-900" data-book-id="${book.id}" data-pdf-url="${book.pdfPreviewUrl || ''}" data-title="${book.title}" data-author="${book.author}">
                                        <i class="fas fa-book-open mr-2"></i> Read
                                    </button>
                                `}
                            </div>
                        `;
                        borrowedBooksList.appendChild(listItem);
                    });
                } else {
                    const noActive = document.createElement('p');
                    noActive.className = 'text-center text-gray-500 mb-4';
                    noActive.textContent = 'No books currently borrowed.';
                    borrowedBooksList.appendChild(noActive);
                }

                // Display Returned Books (History)
                if (returnedIssues.length > 0) {
                    const returnedHeader = document.createElement('h3');
                    returnedHeader.className = 'text-xl font-semibold text-gray-800 mb-2 mt-6 border-t pt-4';
                    returnedHeader.textContent = 'Returned Books History';
                    borrowedBooksList.appendChild(returnedHeader);

                    returnedIssues.forEach(issue => {
                        const book = issue.bookDetails;
                        const listItem = document.createElement('div');
                        listItem.className = 'borrowed-book-item opacity-70'; // Slightly dim returned items
                        listItem.innerHTML = `
                            <img src="${book.coverImageUrl || 'https://placehold.co/80x100/E0E0E0/333333?text=Cover'}" alt="${book.title}" onerror="this.onerror=null;this.src='https://placehold.co/80x100/E0E0E0/333333?text=Cover';">
                            <div class="borrowed-book-details">
                                <h4>${book.title}</h4>
                                <p>by ${book.author}</p>
                                <p>Issued: ${new Date(issue.issueDate).toLocaleDateString()}</p>
                                <p class="text-green-600 font-bold">Returned: ${new Date(issue.returnDate).toLocaleDateString()}</p>
                            </div>
                        `;
                        borrowedBooksList.appendChild(listItem);
                    });
                }
            }
        }

        borrowedBooksList.addEventListener('click', async (e) => {
            if (e.target.classList.contains('return-btn')) {
                const bookId = e.target.dataset.bookId;
                const user = auth.currentUser;

                if (!user) {
                    alert('You must be logged in to return a book.');
                    return;
                }

                showLoadingOverlay();
                try {
                    const idToken = await user.getIdToken();
                    const response = await fetch(`${API_BASE_URL}/api/return/${bookId}`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${idToken}`
                        }
                    });

                    if (response.ok) {
                        alert('Book returned successfully!');
                        // Re-fetch borrowed books to update the modal
                        viewBorrowedBooksBtn.click(); // Simulate click to refresh modal content
                        fetchBooks(); // Refresh main book list
                        // Refresh borrowing status
                        fetchBorrowingStatus();
                    } else {
                        const errorData = await response.json();
                        alert(`Failed to return book: ${errorData.message || response.statusText}`);
                    }
                } catch (error) {
                    console.error('Error returning book:', error);
                    alert('An error occurred while returning the book. Please try again.');
                } finally {
                    hideLoadingOverlay();
                }
            } else if (e.target.classList.contains('renew-btn')) { // Handle Renew Button
                const issueId = e.target.dataset.issueId;
                const user = auth.currentUser;

                if (!user) {
                    alert('You must be logged in to renew a book.');
                    showModal(loginModal);
                    return;
                }

                showLoadingOverlay();
                try {
                    const idToken = await user.getIdToken();
                    const response = await fetch(`${API_BASE_URL}/api/issue/renew/${issueId}`, {
                        method: 'POST',
                        headers: {
                            'Content-Type': 'application/json',
                            'Authorization': `Bearer ${idToken}`
                        }
                    });

                    if (response.ok) {
                        alert('Book renewed successfully!');
                        viewBorrowedBooksBtn.click(); // Refresh borrowed books modal
                    } else {
                        const errorData = await response.json();
                        alert(`Failed to renew book: ${errorData.message || response.statusText}`);
                    }
                } catch (error) {
                    console.error('Error renewing book:', error);
                    alert('An error occurred while renewing the book. Please try again.');
                } finally {
                    hideLoadingOverlay();
                }
            } else if (e.target.classList.contains('listen-btn')) { // Handle Listen Now button in borrowed books modal
                const bookId = e.target.dataset.bookId;
                const audioUrl = e.target.dataset.audioUrl;
                const title = e.target.dataset.title;
                const author = e.target.dataset.author;
                const user = auth.currentUser;

                if (!user) {
                    alert('Please log in to listen to audiobooks.');
                    showModal(loginModal);
                    return;
                }

                if (audioUrl) {
                    audiobookTitle.textContent = title;
                    audiobookAuthor.textContent = `by ${author}`;
                    audioPlayer.src = audioUrl;
                    showModal(audiobookPlayerModal);
                    audioPlayer.play();
                } else {
                    alert('Audiobook content is not available for this book.');
                }
            } else if (e.target.classList.contains('read-btn')) { // Handle Read Now button in borrowed books modal
                const bookId = e.target.dataset.bookId;
                const pdfUrl = e.target.dataset.pdfUrl;
                const title = e.target.dataset.title;
                const author = e.target.dataset.author;
                const user = auth.currentUser;

                if (!user) {
                    alert('Please log in to read e-books.');
                    showModal(loginModal);
                    return;
                }

                ebookTitle.textContent = title;
                ebookAuthor.textContent = `by ${author}`;
                pdfViewerIframe.classList.add('hidden');
                textViewerDiv.classList.add('hidden');
                ebookContentViewer.querySelector('p').classList.remove('hidden'); // Show loading text

                if (pdfUrl) {
                    pdfViewerIframe.src = pdfUrl;
                    pdfViewerIframe.onload = () => {
                        ebookContentViewer.querySelector('p').classList.add('hidden'); // Hide loading text
                        pdfViewerIframe.classList.remove('hidden');
                    };
                    pdfViewerIframe.onerror = () => {
                        ebookContentViewer.querySelector('p').textContent = 'Failed to load PDF preview.';
                        ebookContentViewer.querySelector('p').classList.remove('hidden');
                    };
                } else {
                    // Fallback for text content or no PDF
                    textViewerDiv.textContent = `No PDF preview available. This is a placeholder for the book content of "${title}" by ${author}. In a full implementation, the actual book text would be loaded here.`;
                    ebookContentViewer.querySelector('p').classList.add('hidden'); // Hide loading text
                    textViewerDiv.classList.remove('hidden');
                }
                showModal(ebookReaderModal);
            }
                });

        // --- Reading Progress Functionality ---
        
        // Show reading progress modal for regular users
        readingProgressBtn.addEventListener('click', async () => {
            const user = auth.currentUser;
            if (!user) {
                alert('Please log in to view your reading progress.');
                showModal(loginModal);
                return;
            }

            showLoadingOverlay();
            try {
                const idToken = await user.getIdToken();
                const response = await fetch(`${API_BASE_URL}/api/user/reading-progress`, {
                    headers: { 'Authorization': `Bearer ${idToken}` }
                });

                if (response.ok) {
                    const readingData = await response.json();
                    displayReadingProgress(readingData);
                    showModal(document.getElementById('reading-progress-modal'));
                } else {
                    const errorData = await response.json();
                    alert(`Failed to fetch reading progress: ${errorData.message || response.statusText}`);
                }
            } catch (error) {
                console.error('Error fetching reading progress:', error);
                alert('An error occurred while fetching your reading progress. Please try again.');
                    } finally {
            hideLoadingOverlay();
        }
    });

        // Show reading progress modal for admin users
        document.getElementById('reading-progress-btn-admin')?.addEventListener('click', async () => {
            const user = auth.currentUser;
            if (!user) {
                alert('Please log in to view your reading progress.');
                showModal(loginModal);
                return;
            }

            showLoadingOverlay();
            try {
                const idToken = await user.getIdToken();
                const response = await fetch(`${API_BASE_URL}/api/user/reading-progress`, {
                    headers: { 'Authorization': `Bearer ${idToken}` }
                });

                if (response.ok) {
                    const readingData = await response.json();
                    displayReadingProgress(readingData);
                    showModal(document.getElementById('reading-progress-modal'));
                } else {
                    const errorData = await response.json();
                    alert(`Failed to fetch reading progress: ${errorData.message || response.statusText}`);
                }
            } catch (error) {
                console.error('Error fetching reading progress:', error);
                alert('An error occurred while fetching your reading progress. Please try again.');
            } finally {
                hideLoadingOverlay();
            }
        });

        function displayReadingProgress(data) {
            // Update statistics
            document.getElementById('total-books-read').textContent = data.totalBooksRead || 0;
            document.getElementById('current-reading').textContent = data.currentlyReading || 0;
            document.getElementById('reading-streak').textContent = data.readingStreak || 0;

            // Load reading activity chart
            loadReadingActivityChart(data.readingActivity || []);
            
            // Load genre preferences chart
            loadGenrePreferencesChart(data.genrePreferences || {});
            
            // Display recent reading activity
            displayRecentReadingActivity(data.recentActivity || []);
        }

        function loadReadingActivityChart(activityData) {
            const ctx = document.getElementById('reading-progress-chart');
            if (!ctx) return;

            // Generate sample data for the last 30 days
            const labels = [];
            const data = [];
            const today = new Date();
            
            for (let i = 29; i >= 0; i--) {
                const date = new Date(today);
                date.setDate(date.getDate() - i);
                labels.push(date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
                
                // Use actual data if available, otherwise generate sample data
                const actualData = activityData.find(item => 
                    new Date(item.date).toDateString() === date.toDateString()
                );
                data.push(actualData ? actualData.minutesRead : Math.floor(Math.random() * 120));
            }

            new Chart(ctx, {
                type: 'line',
                data: {
                    labels: labels,
                    datasets: [{
                        label: 'Minutes Read',
                        data: data,
                        borderColor: '#3B82F6',
                        backgroundColor: 'rgba(59, 130, 246, 0.1)',
                        tension: 0.4,
                        fill: true
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: {
                            beginAtZero: true,
                            title: {
                                display: true,
                                text: 'Minutes Read'
                            }
                        }
                    },
                    plugins: {
                        legend: {
                            display: false
                        }
                    }
                }
            });
        }

        function loadGenrePreferencesChart(genreData) {
            const ctx = document.getElementById('genre-preferences-chart');
            if (!ctx) return;

            // Generate sample data if no actual data
            const labels = Object.keys(genreData).length > 0 ? Object.keys(genreData) : 
                          ['Technology', 'Science', 'Business', 'Fiction', 'History'];
            const data = Object.keys(genreData).length > 0 ? Object.values(genreData) : 
                        [30, 25, 20, 15, 10];

            new Chart(ctx, {
                type: 'doughnut',
                data: {
                    labels: labels,
                    datasets: [{
                        data: data,
                        backgroundColor: ['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EF4444', '#06B6D4', '#84CC16', '#F97316']
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'bottom'
                        }
                    }
                }
            });
        }

        function displayRecentReadingActivity(activityData) {
            const container = document.getElementById('recent-reading-activity');
            if (!container) return;

            if (activityData.length === 0) {
                container.innerHTML = '<p class="text-center text-gray-500">No recent reading activity.</p>';
                return;
            }

            container.innerHTML = '';
            activityData.forEach(activity => {
                const activityItem = document.createElement('div');
                activityItem.className = 'flex items-center justify-between p-3 bg-gray-50 rounded-lg';
                activityItem.innerHTML = `
                    <div class="flex items-center space-x-3">
                        <div class="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center">
                            <i class="fas fa-book-open text-blue-600"></i>
                        </div>
                        <div>
                            <div class="font-medium text-gray-900">${activity.bookTitle}</div>
                            <div class="text-sm text-gray-500">${activity.activityType} • ${new Date(activity.date).toLocaleDateString()}</div>
                        </div>
                    </div>
                    <div class="text-right">
                        <div class="text-sm font-medium text-gray-900">${activity.duration || 0} min</div>
                        <div class="text-xs text-gray-500">reading time</div>
                    </div>
                `;
                container.appendChild(activityItem);
            });
        }

        // --- Admin Dashboard Functionality ---
    
    // Show admin dashboard modal
    adminDashboardBtn.addEventListener('click', () => {
        showModal(adminDashboardModal);
        loadAdminDashboard();
    });

    // Admin navigation
    document.addEventListener('click', (e) => {
        if (e.target.classList.contains('admin-nav-link')) {
            e.preventDefault();
            const target = e.target.getAttribute('href').substring(1);
            showAdminPage(target);
        }
    });

    // Show specific admin page
    const showAdminPage = (pageName) => {
        // Hide all admin pages
        document.querySelectorAll('.admin-page-content').forEach(page => {
            page.classList.add('hidden');
        });
        
        // Remove active class from all nav links
        document.querySelectorAll('.admin-nav-link').forEach(link => {
            link.classList.remove('active');
        });
        
        // Show target page and activate nav link
        const targetPage = document.getElementById(`admin-${pageName}-content`);
        const targetLink = document.querySelector(`[href="#${pageName}"]`);
        
        if (targetPage) targetPage.classList.remove('hidden');
        if (targetLink) targetLink.classList.add('active');
        
        // Load page-specific data
        switch(pageName) {
            case 'dashboard':
                loadDashboardData();
                break;
            case 'books':
                loadAdminBooks();
                break;
            case 'users':
                loadAdminUsers();
                break;
            case 'borrow':
                loadBorrowRequests();
                break;
            case 'reports':
                loadReports();
                break;
        }
    };

    // Load admin dashboard data
    const loadAdminDashboard = async () => {
        showAdminPage('dashboard');
        await loadDashboardData();
    };

    // Load dashboard overview data
    const loadDashboardData = async () => {
        try {
            const idToken = await auth.currentUser?.getIdToken();
            if (!idToken) return;

            // Load basic stats
            const [booksResponse, usersResponse, borrowsResponse] = await Promise.all([
                fetch(`${API_BASE_URL}/api/books`, {
                    headers: { 'Authorization': `Bearer ${idToken}` }
                }),
                fetch(`${API_BASE_URL}/api/admin/users`, {
                    headers: { 'Authorization': `Bearer ${idToken}` }
                }),
                fetch(`${API_BASE_URL}/api/admin/borrow-requests`, {
                    headers: { 'Authorization': `Bearer ${idToken}` }
                })
            ]);

            if (booksResponse.ok) {
                const books = await booksResponse.json();
                document.getElementById('total-books').textContent = books.length;
            }

            if (usersResponse.ok) {
                const users = await usersResponse.json();
                document.getElementById('total-users').textContent = users.length;
            }

            if (borrowsResponse.ok) {
                const borrows = await borrowsResponse.json();
                const activeBorrows = borrows.filter(b => !b.returnDate).length;
                document.getElementById('active-borrows').textContent = activeBorrows;
            }

            // Load charts
            loadDashboardCharts();
            
        } catch (error) {
            console.error('Error loading dashboard data:', error);
        }
    };

    // Load admin books management
    const loadAdminBooks = async () => {
        try {
            const idToken = await auth.currentUser?.getIdToken();
            if (!idToken) return;

            const response = await fetch(`${API_BASE_URL}/api/books`, {
                headers: { 'Authorization': `Bearer ${idToken}` }
            });

            if (response.ok) {
                const books = await response.json();
                displayAdminBooks(books);
            }
        } catch (error) {
            console.error('Error loading admin books:', error);
        }
    };

    // Display admin books table
    const displayAdminBooks = (books) => {
        const tbody = document.getElementById('admin-books-table-body');
        tbody.innerHTML = '';

        books.forEach(book => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td class="px-6 py-4 whitespace-nowrap">
                    <div class="flex items-center">
                        <img class="h-10 w-10 rounded-lg object-cover" src="${book.coverImageUrl || 'https://placehold.co/40x40/E0E0E0/333333?text=Cover'}" alt="${book.title}">
                        <div class="ml-4">
                            <div class="text-sm font-medium text-gray-900">${book.title}</div>
                            <div class="text-sm text-gray-500">${book.author}</div>
                        </div>
                    </div>
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${book.genre || 'N/A'}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${book.rating ? book.rating.toFixed(1) : 'N/A'}</td>
                <td class="px-6 py-4 whitespace-nowrap">
                    <span class="px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${book.isAvailable ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}">
                        ${book.isAvailable ? 'Available' : 'Borrowed'}
                    </span>
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <button class="text-orange-600 hover:text-orange-900 mr-3 edit-book-btn" data-book-id="${book.id}">Edit</button>
                    <button class="text-red-600 hover:text-red-900 delete-book-btn" data-book-id="${book.id}">Delete</button>
                </td>
            `;
            tbody.appendChild(row);
        });
    };

    // Load admin users
    const loadAdminUsers = async () => {
        try {
            const idToken = await auth.currentUser?.getIdToken();
            if (!idToken) return;

            const response = await fetch(`${API_BASE_URL}/api/admin/users`, {
                headers: { 'Authorization': `Bearer ${idToken}` }
            });

            if (response.ok) {
                const users = await response.json();
                displayAdminUsers(users);
            }
        } catch (error) {
            console.error('Error loading admin users:', error);
        }
    };

    // Display admin users table
    const displayAdminUsers = (users) => {
        const tbody = document.getElementById('admin-users-table-body');
        tbody.innerHTML = '';

        users.forEach(user => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td class="px-6 py-4 whitespace-nowrap">
                    <div class="flex items-center">
                        <div class="h-10 w-10 rounded-full bg-gray-300 flex items-center justify-center">
                            <span class="text-sm font-medium text-gray-700">${user.name?.charAt(0) || 'U'}</span>
                        </div>
                        <div class="ml-4">
                            <div class="text-sm font-medium text-gray-900">${user.name || 'Unknown'}</div>
                            <div class="text-sm text-gray-500">${user.email}</div>
                        </div>
                    </div>
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${user.role || 'student'}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${user.totalBooksBorrowed || 0}</td>
                <td class="px-6 py-4 whitespace-nowrap">
                    <span class="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-green-100 text-green-800">
                        Active
                    </span>
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <button class="text-blue-600 hover:text-blue-900 mr-3 change-role-btn" data-user-id="${user.id}">Change Role</button>
                    <button class="text-red-600 hover:text-red-900 block-user-btn" data-user-id="${user.id}">Block</button>
                </td>
            `;
            tbody.appendChild(row);
        });
    };

    // Load borrow requests
    const loadBorrowRequests = async () => {
        try {
            const idToken = await auth.currentUser?.getIdToken();
            if (!idToken) return;

            const response = await fetch(`${API_BASE_URL}/api/admin/borrow-requests`, {
                headers: { 'Authorization': `Bearer ${idToken}` }
            });

            if (response.ok) {
                const requests = await response.json();
                displayBorrowRequests(requests);
            }
        } catch (error) {
            console.error('Error loading borrow requests:', error);
        }
    };

    // Display borrow requests table
    const displayBorrowRequests = (requests) => {
        const tbody = document.getElementById('admin-borrow-table-body');
        tbody.innerHTML = '';

        requests.forEach(request => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${request.userName || 'Unknown'}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${request.bookTitle || 'Unknown'}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${new Date(request.issueDate).toLocaleDateString()}</td>
                <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-900">${new Date(request.dueDate).toLocaleDateString()}</td>
                <td class="px-6 py-4 whitespace-nowrap">
                    <span class="px-2 inline-flex text-xs leading-5 font-semibold rounded-full bg-yellow-100 text-yellow-800">
                        Active
                    </span>
                </td>
                <td class="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <button class="text-green-600 hover:text-green-900 mr-3 approve-request-btn" data-request-id="${request.id}">Approve</button>
                    <button class="text-red-600 hover:text-red-900 deny-request-btn" data-request-id="${request.id}">Deny</button>
                </td>
            `;
            tbody.appendChild(row);
        });
    };

    // Load reports and analytics
    const loadReports = async () => {
        try {
            // Load charts
            loadReportCharts();
            
            // Load top books
            const idToken = await auth.currentUser?.getIdToken();
            if (!idToken) return;

            const response = await fetch(`${API_BASE_URL}/api/admin/top-books`, {
                headers: { 'Authorization': `Bearer ${idToken}` }
            });

            if (response.ok) {
                const topBooks = await response.json();
                displayTopBooks(topBooks);
            }
        } catch (error) {
            console.error('Error loading reports:', error);
        }
    };

    // Display top books
    const displayTopBooks = (books) => {
        const container = document.getElementById('top-books-list');
        container.innerHTML = '';

        books.forEach((book, index) => {
            const bookItem = document.createElement('div');
            bookItem.className = 'flex items-center space-x-4 p-4 bg-gray-50 rounded-lg';
            bookItem.innerHTML = `
                <div class="flex-shrink-0 w-8 h-8 bg-orange-100 text-orange-600 rounded-full flex items-center justify-center font-bold">
                    ${index + 1}
                </div>
                <img class="h-12 w-8 rounded object-cover" src="${book.coverImageUrl || 'https://placehold.co/32x48/E0E0E0/333333?text=Cover'}" alt="${book.title}">
                <div class="flex-1">
                    <h4 class="text-sm font-medium text-gray-900">${book.title}</h4>
                    <p class="text-sm text-gray-500">${book.author}</p>
                </div>
                <div class="text-right">
                    <div class="text-sm font-medium text-gray-900">${book.borrowCount || 0}</div>
                    <div class="text-xs text-gray-500">borrows</div>
                </div>
            `;
            container.appendChild(bookItem);
        });
    };

    // Load dashboard charts
    const loadDashboardCharts = () => {
        // Popular Genres Chart
        const genresCtx = document.getElementById('genres-chart');
        if (genresCtx) {
            new Chart(genresCtx, {
                type: 'doughnut',
                data: {
                    labels: ['Technology', 'Science', 'Business', 'Fiction', 'History'],
                    datasets: [{
                        data: [30, 25, 20, 15, 10],
                        backgroundColor: ['#3B82F6', '#10B981', '#F59E0B', '#8B5CF6', '#EF4444']
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false
                }
            });
        }

        // Borrowing Trends Chart
        const trendsCtx = document.getElementById('borrowing-trends-chart');
        if (trendsCtx) {
            new Chart(trendsCtx, {
                type: 'line',
                data: {
                    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
                    datasets: [{
                        label: 'Books Borrowed',
                        data: [65, 59, 80, 81, 56, 55],
                        borderColor: '#F59E0B',
                        backgroundColor: 'rgba(245, 158, 11, 0.1)',
                        tension: 0.4
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: {
                            beginAtZero: true
                        }
                    }
                }
            });
        }
    };

    // Load report charts
    const loadReportCharts = () => {
        // Monthly Borrows Chart
        const monthlyCtx = document.getElementById('monthly-borrows-chart');
        if (monthlyCtx) {
            new Chart(monthlyCtx, {
                type: 'bar',
                data: {
                    labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
                    datasets: [{
                        label: 'Borrows',
                        data: [65, 59, 80, 81, 56, 55],
                        backgroundColor: '#3B82F6'
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false
                }
            });
        }

        // User Activity Chart
        const activityCtx = document.getElementById('user-activity-chart');
        if (activityCtx) {
            new Chart(activityCtx, {
                type: 'doughnut',
                data: {
                    labels: ['Active', 'Inactive', 'New'],
                    datasets: [{
                        data: [70, 20, 10],
                        backgroundColor: ['#10B981', '#6B7280', '#3B82F6']
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false
                }
            });
        }
    };

    // Add book functionality
    document.getElementById('add-book-btn')?.addEventListener('click', () => {
        document.getElementById('book-modal-title').textContent = 'Add New Book';
        document.getElementById('book-form').reset();
        showModal(document.getElementById('book-modal'));
    });

    // Book form submission
    document.getElementById('book-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const formData = {
            title: document.getElementById('book-title').value,
            author: document.getElementById('book-author').value,
            genre: document.getElementById('book-genre').value,
            rating: parseFloat(document.getElementById('book-rating').value) || 0,
            mediaTag: document.getElementById('book-media-tag').value,
            coverImageUrl: document.getElementById('book-cover-url').value || null,
            description: document.getElementById('book-description').value,
            isAvailable: document.getElementById('book-available').checked
        };

        try {
            const idToken = await auth.currentUser?.getIdToken();
            if (!idToken) return;

            const response = await fetch(`${API_BASE_URL}/api/books`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${idToken}`
                },
                body: JSON.stringify(formData)
            });

            if (response.ok) {
                showToast('Success', 'Book added successfully!', 'success');
                hideModal(document.getElementById('book-modal'));
                loadAdminBooks();
            } else {
                const error = await response.json();
                showToast('Error', error.message || 'Failed to add book', 'error');
            }
        } catch (error) {
            console.error('Error adding book:', error);
            showToast('Error', 'Failed to add book', 'error');
        }
    });

    // Cancel book form
    document.getElementById('cancel-book-btn')?.addEventListener('click', () => {
        hideModal(document.getElementById('book-modal'));
    });

    // Show toast notification
    const showToast = (title, message, type = 'success') => {
        const toast = document.getElementById('toast');
        const toastIcon = document.getElementById('toast-icon');
        const toastTitle = document.getElementById('toast-title');
        const toastMessage = document.getElementById('toast-message');

        toastIcon.className = `fas ${type === 'success' ? 'fa-check-circle text-green-500' : 'fa-exclamation-circle text-red-500'} text-xl mr-3`;
        toastTitle.textContent = title;
        toastMessage.textContent = message;

        toast.classList.remove('hidden');
        setTimeout(() => {
            toast.classList.add('hidden');
        }, 3000);
    };

    // Update current time
    const updateCurrentTime = () => {
        const timeElement = document.getElementById('current-time');
        if (timeElement) {
            timeElement.textContent = new Date().toLocaleTimeString();
        }
    };

    // Update time every second
    setInterval(updateCurrentTime, 1000);
    updateCurrentTime();

    // --- Create Admin User Functionality ---
    // Removed as per requirements - using single default admin credentials

    // Borrowing Status Logic
    const fetchBorrowingStatus = async () => {
        if (!auth.currentUser) return;
        
        try {
            const idToken = await auth.currentUser.getIdToken();
            const response = await fetch(`${API_BASE_URL}/api/user/borrowing-status`, {
                headers: {
                    'Authorization': `Bearer ${idToken}`
                }
            });
            
            if (response.ok) {
                const status = await response.json();
                updateBorrowingStatusDisplay(status);
            }
        } catch (error) {
            console.error('Error fetching borrowing status:', error);
        }
    };

    const updateBorrowingStatusDisplay = (status) => {
        // Update UI to show current borrowing status
        const statusIndicator = document.getElementById('borrowing-status-indicator');
        if (statusIndicator) {
            statusIndicator.textContent = `${status.currentBorrows}/${status.maxAllowed} books borrowed`;
            statusIndicator.className = status.canBorrowMore ? 
                'text-green-600 font-semibold' : 'text-red-600 font-semibold';
        }
        
        // Update borrow buttons based on availability
        const borrowButtons = document.querySelectorAll('.borrow-btn');
        borrowButtons.forEach(btn => {
            if (!status.canBorrowMore) {
                btn.disabled = true;
                btn.textContent = 'Borrow Limit Reached';
                btn.className = 'borrow-btn bg-gray-400 text-white px-4 py-2 rounded-lg font-medium cursor-not-allowed';
            }
        });
    };

    // Enhanced Recommendations Logic with User ID
    const fetchRecommendations = async () => {
        loadingRecommendationsMessage.classList.remove('hidden');
        noRecommendationsMessage.classList.add('hidden');
        recommendedBookList.innerHTML = ''; // Clear existing recommendations

        try {
            let url = `${API_BASE_URL}/api/recommendations`;
            
            // If user is logged in, include user ID for personalized recommendations
            if (auth.currentUser) {
                url += `?userId=${auth.currentUser.uid}`;
            }
            
            const response = await fetch(url);
            const data = await response.json();
            
            // Handle new response format
            const recommendedBooks = data.recommendations || data;

            if (recommendedBooks.length === 0) {
                noRecommendationsMessage.classList.remove('hidden');
            } else {
                recommendedBooks.forEach(book => {
                    const bookCard = createBookCard(book, true); // Pass true for enhanced card
                    recommendedBookList.appendChild(bookCard);
                });
            }
        } catch (error) {
            console.error('Error fetching recommendations:', error);
            noRecommendationsMessage.classList.remove('hidden');
            noRecommendationsMessage.textContent = 'Failed to load recommendations.';
        } finally {
            loadingRecommendationsMessage.classList.add('hidden');
        }
    };

    // Initial Load
    fetchBooks(); // Load books on page load
    // Recommendations will be fetched by onAuthStateChanged if user is logged in
});
    