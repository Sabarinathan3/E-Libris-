// Admin Dashboard JavaScript
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js';
import { 
    getAuth, 
    signInWithEmailAndPassword, 
    onAuthStateChanged, 
    signOut 
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js';
import { 
    getFirestore, 
    collection, 
    getDocs, 
    doc, 
    updateDoc, 
    deleteDoc, 
    addDoc, 
    query, 
    where, 
    orderBy, 
    limit,
    serverTimestamp 
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js';

// Firebase configuration (import from your existing config)
import { firebaseConfig } from './firebase-config.js';

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Global variables
let currentUser = null;
let currentPage = 'dashboard';
let charts = {};

// DOM elements
const elements = {
    sidebar: document.getElementById('sidebar'),
    sidebarToggle: document.getElementById('sidebar-toggle'),
    pageTitle: document.getElementById('page-title'),
    loadingOverlay: document.getElementById('loading-overlay'),
    logoutBtn: document.getElementById('logout-btn'),
    adminName: document.getElementById('admin-name'),
    currentTime: document.getElementById('current-time'),
    notificationBadge: document.getElementById('notification-badge')
};

// Initialize admin dashboard
document.addEventListener('DOMContentLoaded', function() {
    initializeAdmin();
    setupEventListeners();
    updateCurrentTime();
    setInterval(updateCurrentTime, 1000);
});

// Initialize admin functionality
async function initializeAdmin() {
    try {
        showLoading();
        
        // Check authentication
        onAuthStateChanged(auth, async (user) => {
            if (user) {
                currentUser = user;
                await checkAdminRole(user.uid);
                await loadDashboardData();
                hideLoading();
            } else {
                // Redirect to login if not authenticated
                window.location.href = 'index.html';
            }
        });
        
    } catch (error) {
        console.error('Error initializing admin:', error);
        showToast('Error initializing admin dashboard', 'error');
        hideLoading();
    }
}

// Check if user has admin role
async function checkAdminRole(uid) {
    try {
        const userDoc = await getDocs(query(collection(db, 'users'), where('__name__', '==', uid)));
        if (!userDoc.empty) {
            const userData = userDoc.docs[0].data();
            if (userData.role !== 'admin') {
                showToast('Access denied. Admin role required.', 'error');
                window.location.href = 'index.html';
                return;
            }
            elements.adminName.textContent = userData.name || 'Admin User';
        }
    } catch (error) {
        console.error('Error checking admin role:', error);
        showToast('Error verifying admin access', 'error');
    }
}

// Setup event listeners
function setupEventListeners() {
    // Navigation
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', handleNavigation);
    });
    
    // Sidebar toggle
    elements.sidebarToggle?.addEventListener('click', toggleSidebar);
    
    // Logout
    elements.logoutBtn?.addEventListener('click', handleLogout);
    
    // Book management
    document.getElementById('add-book-btn')?.addEventListener('click', showAddBookModal);
    document.getElementById('book-form')?.addEventListener('submit', handleBookSubmit);
    document.getElementById('cancel-book-btn')?.addEventListener('click', hideBookModal);
    
    // Search and filters
    document.getElementById('book-search')?.addEventListener('input', debounce(handleBookSearch, 300));
    document.getElementById('genre-filter')?.addEventListener('change', handleBookFilter);
    document.getElementById('availability-filter')?.addEventListener('change', handleBookFilter);
    
    // User management
    document.getElementById('user-search')?.addEventListener('input', debounce(handleUserSearch, 300));
    document.getElementById('role-filter')?.addEventListener('change', handleUserFilter);
    document.getElementById('status-filter')?.addEventListener('change', handleUserFilter);
    
    // Borrow management
    document.getElementById('request-status-filter')?.addEventListener('change', handleBorrowFilter);
    document.getElementById('date-filter')?.addEventListener('change', handleBorrowFilter);
    
    // Export buttons
    document.getElementById('export-users-btn')?.addEventListener('click', () => exportReport('users'));
    document.getElementById('export-books-btn')?.addEventListener('click', () => exportReport('books'));
    document.getElementById('export-borrows-btn')?.addEventListener('click', () => exportReport('borrows'));
    
    // Modal close buttons
    document.querySelectorAll('.modal-close-btn').forEach(btn => {
        btn.addEventListener('click', hideAllModals);
    });
    
    // Click outside modal to close
    window.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal')) {
            hideAllModals();
        }
    });
}

// Navigation handling
function handleNavigation(e) {
    e.preventDefault();
    const target = e.currentTarget.getAttribute('href').substring(1);
    
    if (target === currentPage) return;
    
    // Update navigation state
    document.querySelectorAll('.nav-link').forEach(link => link.classList.remove('active'));
    e.currentTarget.classList.add('active');
    
    // Show target page
    showPage(target);
    currentPage = target;
}

// Show specific page
function showPage(pageName) {
    // Hide all pages
    document.querySelectorAll('.page-content').forEach(page => {
        page.classList.add('hidden');
    });
    
    // Show target page
    const targetPage = document.getElementById(`${pageName}-content`);
    if (targetPage) {
        targetPage.classList.remove('hidden');
        elements.pageTitle.textContent = getPageTitle(pageName);
        
        // Load page-specific data
        switch (pageName) {
            case 'dashboard':
                loadDashboardData();
                break;
            case 'books':
                loadBooks();
                break;
            case 'users':
                loadUsers();
                break;
            case 'borrow':
                loadBorrowRequests();
                break;
            case 'reports':
                loadReports();
                break;
        }
    }
}

// Get page title
function getPageTitle(pageName) {
    const titles = {
        dashboard: 'Dashboard',
        books: 'Manage Books',
        users: 'Manage Users',
        borrow: 'Borrow Requests',
        reports: 'Reports & Analytics'
    };
    return titles[pageName] || 'Dashboard';
}

// Load dashboard data
async function loadDashboardData() {
    try {
        showLoading();
        
        // Load statistics
        await Promise.all([
            loadStatistics(),
            loadRecentActivity(),
            loadCharts()
        ]);
        
        hideLoading();
    } catch (error) {
        console.error('Error loading dashboard data:', error);
        showToast('Error loading dashboard data', 'error');
        hideLoading();
    }
}

// Load statistics
async function loadStatistics() {
    try {
        const [booksSnapshot, usersSnapshot, borrowsSnapshot] = await Promise.all([
            getDocs(collection(db, 'books')),
            getDocs(collection(db, 'users')),
            getDocs(query(collection(db, 'issues'), where('returnDate', '==', null)))
        ]);
        
        document.getElementById('total-books').textContent = booksSnapshot.size;
        document.getElementById('total-users').textContent = usersSnapshot.size;
        document.getElementById('active-borrows').textContent = borrowsSnapshot.size;
        
        // Calculate monthly growth (mock data for now)
        const monthlyGrowth = Math.floor(Math.random() * 20) + 5;
        document.getElementById('monthly-growth').textContent = `+${monthlyGrowth}%`;
        
    } catch (error) {
        console.error('Error loading statistics:', error);
    }
}

// Load recent activity
async function loadRecentActivity() {
    try {
        const recentActivity = document.getElementById('recent-activity');
        
        // Get recent borrows
        const borrowsSnapshot = await getDocs(
            query(collection(db, 'issues'), orderBy('issueDate', 'desc'), limit(5))
        );
        
        if (borrowsSnapshot.empty) {
            recentActivity.innerHTML = '<div class="empty-state"><i class="fas fa-info-circle"></i><p>No recent activity</p></div>';
            return;
        }
        
        const activities = [];
        for (const doc of borrowsSnapshot.docs) {
            const borrowData = doc.data();
            const bookDoc = await getDocs(query(collection(db, 'books'), where('__name__', '==', borrowData.bookId)));
            const userDoc = await getDocs(query(collection(db, 'users'), where('__name__', '==', borrowData.userId)));
            
            if (!bookDoc.empty && !userDoc.empty) {
                const bookData = bookDoc.docs[0].data();
                const userData = userDoc.docs[0].data();
                
                activities.push({
                    type: 'borrow',
                    message: `${userData.name} borrowed "${bookData.title}"`,
                    time: new Date(borrowData.issueDate).toLocaleDateString(),
                    icon: 'fas fa-book'
                });
            }
        }
        
        // Render activities
        recentActivity.innerHTML = activities.map(activity => `
            <div class="flex items-center space-x-3 p-3 bg-gray-50 rounded-lg">
                <i class="${activity.icon} text-orange-500"></i>
                <div class="flex-1">
                    <p class="text-sm text-gray-900">${activity.message}</p>
                    <p class="text-xs text-gray-500">${activity.time}</p>
                </div>
            </div>
        `).join('');
        
    } catch (error) {
        console.error('Error loading recent activity:', error);
        document.getElementById('recent-activity').innerHTML = '<div class="empty-state"><i class="fas fa-exclamation-triangle"></i><p>Error loading activity</p></div>';
    }
}

// Load charts
async function loadCharts() {
    try {
        // Genres chart
        await loadGenresChart();
        
        // Borrowing trends chart
        await loadBorrowingTrendsChart();
        
    } catch (error) {
        console.error('Error loading charts:', error);
    }
}

// Load genres chart
async function loadGenresChart() {
    try {
        const booksSnapshot = await getDocs(collection(db, 'books'));
        const genreCounts = {};
        
        booksSnapshot.docs.forEach(doc => {
            const genre = doc.data().genre || 'Unknown';
            genreCounts[genre] = (genreCounts[genre] || 0) + 1;
        });
        
        const ctx = document.getElementById('genres-chart').getContext('2d');
        
        if (charts.genres) {
            charts.genres.destroy();
        }
        
        charts.genres = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: Object.keys(genreCounts),
                datasets: [{
                    data: Object.values(genreCounts),
                    backgroundColor: [
                        '#3B82F6', '#10B981', '#F59E0B', '#EF4444',
                        '#8B5CF6', '#06B6D4', '#84CC16', '#F97316'
                    ]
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
        
    } catch (error) {
        console.error('Error loading genres chart:', error);
    }
}

// Load borrowing trends chart
async function loadBorrowingTrendsChart() {
    try {
        const issuesSnapshot = await getDocs(collection(db, 'issues'));
        
        // Group by month (last 6 months)
        const monthlyData = {};
        const now = new Date();
        
        for (let i = 5; i >= 0; i--) {
            const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const monthKey = date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
            monthlyData[monthKey] = 0;
        }
        
        issuesSnapshot.docs.forEach(doc => {
            const issueDate = new Date(doc.data().issueDate);
            const monthKey = issueDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
            if (monthlyData.hasOwnProperty(monthKey)) {
                monthlyData[monthKey]++;
            }
        });
        
        const ctx = document.getElementById('borrowing-trends-chart').getContext('2d');
        
        if (charts.borrowingTrends) {
            charts.borrowingTrends.destroy();
        }
        
        charts.borrowingTrends = new Chart(ctx, {
            type: 'line',
            data: {
                labels: Object.keys(monthlyData),
                datasets: [{
                    label: 'Books Borrowed',
                    data: Object.values(monthlyData),
                    borderColor: '#F97316',
                    backgroundColor: 'rgba(249, 115, 22, 0.1)',
                    tension: 0.4,
                    fill: true
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        }
                    }
                }
            }
        });
        
    } catch (error) {
        console.error('Error loading borrowing trends chart:', error);
    }
}

// Load books
async function loadBooks() {
    try {
        showLoading();
        
        const booksSnapshot = await getDocs(collection(db, 'books'));
        const books = booksSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));
        
        renderBooksTable(books);
        hideLoading();
        
    } catch (error) {
        console.error('Error loading books:', error);
        showToast('Error loading books', 'error');
        hideLoading();
    }
}

// Render books table
function renderBooksTable(books) {
    const tbody = document.getElementById('books-table-body');
    
    if (books.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="px-6 py-4 text-center text-gray-500">
                    <div class="empty-state">
                        <i class="fas fa-book"></i>
                        <p>No books found</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = books.map(book => `
        <tr>
            <td class="px-6 py-4">
                <div class="flex items-center">
                    <img src="${book.coverImageUrl || 'https://placehold.co/50x70/E0E0E0/333333?text=No+Cover'}" 
                         alt="${book.title}" class="w-12 h-16 object-cover rounded mr-3">
                    <div>
                        <div class="text-sm font-medium text-gray-900">${book.title}</div>
                        <div class="text-sm text-gray-500">${book.author}</div>
                    </div>
                </div>
            </td>
            <td class="px-6 py-4 text-sm text-gray-900">${book.genre || 'N/A'}</td>
            <td class="px-6 py-4 text-sm text-gray-900">${book.rating || 'N/A'}</td>
            <td class="px-6 py-4">
                <span class="status-badge ${book.isAvailable ? 'status-available' : 'status-borrowed'}">
                    ${book.isAvailable ? 'Available' : 'Borrowed'}
                </span>
            </td>
            <td class="px-6 py-4 text-sm font-medium">
                <button onclick="editBook('${book.id}')" class="text-orange-600 hover:text-orange-900 mr-3">
                    <i class="fas fa-edit"></i>
                </button>
                <button onclick="deleteBook('${book.id}')" class="text-red-600 hover:text-red-900">
                    <i class="fas fa-trash"></i>
                </button>
            </td>
        </tr>
    `).join('');
}

// Load users
async function loadUsers() {
    try {
        showLoading();
        
        const usersSnapshot = await getDocs(collection(db, 'users'));
        const users = usersSnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));
        
        renderUsersTable(users);
        hideLoading();
        
    } catch (error) {
        console.error('Error loading users:', error);
        showToast('Error loading users', 'error');
        hideLoading();
    }
}

// Render users table
function renderUsersTable(users) {
    const tbody = document.getElementById('users-table-body');
    
    if (users.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="5" class="px-6 py-4 text-center text-gray-500">
                    <div class="empty-state">
                        <i class="fas fa-users"></i>
                        <p>No users found</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = users.map(user => `
        <tr>
            <td class="px-6 py-4">
                <div class="flex items-center">
                    <div class="w-10 h-10 bg-gray-300 rounded-full flex items-center justify-center mr-3">
                        <i class="fas fa-user text-gray-600"></i>
                    </div>
                    <div>
                        <div class="text-sm font-medium text-gray-900">${user.name || 'Unknown'}</div>
                        <div class="text-sm text-gray-500">${user.email || 'N/A'}</div>
                    </div>
                </div>
            </td>
            <td class="px-6 py-4 text-sm text-gray-900">${user.role || 'N/A'}</td>
            <td class="px-6 py-4 text-sm text-gray-900">${user.totalBooksBorrowed || 0}</td>
            <td class="px-6 py-4">
                <span class="status-badge status-active">
                    Active
                </span>
            </td>
            <td class="px-6 py-4 text-sm font-medium">
                <button onclick="toggleUserStatus('${user.id}')" class="text-blue-600 hover:text-blue-900 mr-3">
                    <i class="fas fa-ban"></i>
                </button>
                <button onclick="changeUserRole('${user.id}')" class="text-green-600 hover:text-green-900">
                    <i class="fas fa-user-cog"></i>
                </button>
            </td>
        </tr>
    `).join('');
}

// Load borrow requests
async function loadBorrowRequests() {
    try {
        showLoading();
        
        const issuesSnapshot = await getDocs(collection(db, 'issues'));
        const issues = [];
        
        for (const doc of issuesSnapshot.docs) {
            const issueData = doc.data();
            const bookDoc = await getDocs(query(collection(db, 'books'), where('__name__', '==', issueData.bookId)));
            const userDoc = await getDocs(query(collection(db, 'users'), where('__name__', '==', issueData.userId)));
            
            if (!bookDoc.empty && !userDoc.empty) {
                const bookData = bookDoc.docs[0].data();
                const userData = userDoc.docs[0].data();
                
                issues.push({
                    id: doc.id,
                    ...issueData,
                    bookTitle: bookData.title,
                    userName: userData.name
                });
            }
        }
        
        renderBorrowTable(issues);
        hideLoading();
        
    } catch (error) {
        console.error('Error loading borrow requests:', error);
        showToast('Error loading borrow requests', 'error');
        hideLoading();
    }
}

// Render borrow table
function renderBorrowTable(issues) {
    const tbody = document.getElementById('borrow-table-body');
    
    if (issues.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="6" class="px-6 py-4 text-center text-gray-500">
                    <div class="empty-state">
                        <i class="fas fa-exchange-alt"></i>
                        <p>No borrow requests found</p>
                    </div>
                </td>
            </tr>
        `;
        return;
    }
    
    tbody.innerHTML = issues.map(issue => `
        <tr>
            <td class="px-6 py-4 text-sm text-gray-900">${issue.userName}</td>
            <td class="px-6 py-4 text-sm text-gray-900">${issue.bookTitle}</td>
            <td class="px-6 py-4 text-sm text-gray-900">${new Date(issue.issueDate).toLocaleDateString()}</td>
            <td class="px-6 py-4 text-sm text-gray-900">${new Date(issue.dueDate).toLocaleDateString()}</td>
            <td class="px-6 py-4">
                <span class="status-badge ${issue.returnDate ? 'status-approved' : 'status-pending'}">
                    ${issue.returnDate ? 'Returned' : 'Active'}
                </span>
            </td>
            <td class="px-6 py-4 text-sm font-medium">
                ${!issue.returnDate ? `
                    <button onclick="approveReturn('${issue.id}')" class="text-green-600 hover:text-green-900 mr-3">
                        <i class="fas fa-check"></i>
                    </button>
                ` : ''}
                <button onclick="viewIssueDetails('${issue.id}')" class="text-blue-600 hover:text-blue-900">
                    <i class="fas fa-eye"></i>
                </button>
            </td>
        </tr>
    `).join('');
}

// Load reports
async function loadReports() {
    try {
        showLoading();
        
        // Load monthly borrows chart
        await loadMonthlyBorrowsChart();
        
        // Load user activity chart
        await loadUserActivityChart();
        
        // Load top books
        await loadTopBooks();
        
        hideLoading();
        
    } catch (error) {
        console.error('Error loading reports:', error);
        showToast('Error loading reports', 'error');
        hideLoading();
    }
}

// Load monthly borrows chart
async function loadMonthlyBorrowsChart() {
    try {
        const ctx = document.getElementById('monthly-borrows-chart').getContext('2d');
        
        if (charts.monthlyBorrows) {
            charts.monthlyBorrows.destroy();
        }
        
        // Mock data for now
        charts.monthlyBorrows = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
                datasets: [{
                    label: 'Books Borrowed',
                    data: [65, 59, 80, 81, 56, 55],
                    backgroundColor: '#3B82F6'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false
            }
        });
        
    } catch (error) {
        console.error('Error loading monthly borrows chart:', error);
    }
}

// Load user activity chart
async function loadUserActivityChart() {
    try {
        const ctx = document.getElementById('user-activity-chart').getContext('2d');
        
        if (charts.userActivity) {
            charts.userActivity.destroy();
        }
        
        // Mock data for now
        charts.userActivity = new Chart(ctx, {
            type: 'line',
            data: {
                labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
                datasets: [{
                    label: 'Active Users',
                    data: [12, 19, 3, 5, 2, 3, 7],
                    borderColor: '#10B981',
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false
            }
        });
        
    } catch (error) {
        console.error('Error loading user activity chart:', error);
    }
}

// Load top books
async function loadTopBooks() {
    try {
        const topBooksList = document.getElementById('top-books-list');
        
        // Get books with borrow counts
        const issuesSnapshot = await getDocs(collection(db, 'issues'));
        const bookBorrowCounts = {};
        
        issuesSnapshot.docs.forEach(doc => {
            const bookId = doc.data().bookId;
            bookBorrowCounts[bookId] = (bookBorrowCounts[bookId] || 0) + 1;
        });
        
        // Sort by borrow count
        const sortedBookIds = Object.keys(bookBorrowCounts).sort((a, b) => bookBorrowCounts[b] - bookBorrowCounts[a]);
        
        // Get top 5 books
        const topBooks = [];
        for (const bookId of sortedBookIds.slice(0, 5)) {
            const bookDoc = await getDocs(query(collection(db, 'books'), where('__name__', '==', bookId)));
            if (!bookDoc.empty) {
                const bookData = bookDoc.docs[0].data();
                topBooks.push({
                    ...bookData,
                    borrowCount: bookBorrowCounts[bookId]
                });
            }
        }
        
        if (topBooks.length === 0) {
            topBooksList.innerHTML = '<div class="empty-state"><i class="fas fa-book"></i><p>No books found</p></div>';
            return;
        }
        
        topBooksList.innerHTML = topBooks.map((book, index) => `
            <div class="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                <div class="flex items-center space-x-4">
                    <div class="text-2xl font-bold text-orange-500">${index + 1}</div>
                    <img src="${book.coverImageUrl || 'https://placehold.co/50x70/E0E0E0/333333?text=No+Cover'}" 
                         alt="${book.title}" class="w-12 h-16 object-cover rounded">
                    <div>
                        <div class="font-medium text-gray-900">${book.title}</div>
                        <div class="text-sm text-gray-500">${book.author}</div>
                    </div>
                </div>
                <div class="text-right">
                    <div class="text-lg font-bold text-orange-500">${book.borrowCount}</div>
                    <div class="text-sm text-gray-500">borrows</div>
                </div>
            </div>
        `).join('');
        
    } catch (error) {
        console.error('Error loading top books:', error);
        document.getElementById('top-books-list').innerHTML = '<div class="empty-state"><i class="fas fa-exclamation-triangle"></i><p>Error loading top books</p></div>';
    }
}

// Book management functions
function showAddBookModal() {
    document.getElementById('book-modal-title').textContent = 'Add New Book';
    document.getElementById('book-form').reset();
    document.getElementById('book-modal').classList.remove('hidden');
}

function hideBookModal() {
    document.getElementById('book-modal').classList.add('hidden');
}

async function handleBookSubmit(e) {
    e.preventDefault();
    
    try {
        showLoading();
        
        const formData = new FormData(e.target);
        const bookData = {
            title: formData.get('title') || document.getElementById('book-title').value,
            author: formData.get('author') || document.getElementById('book-author').value,
            genre: formData.get('genre') || document.getElementById('book-genre').value,
            rating: parseFloat(document.getElementById('book-rating').value) || 0,
            mediaTag: document.getElementById('book-media-tag').value,
            coverImageUrl: document.getElementById('book-cover-url').value,
            description: document.getElementById('book-description').value,
            isAvailable: document.getElementById('book-available').checked,
            createdAt: serverTimestamp()
        };
        
        await addDoc(collection(db, 'books'), bookData);
        
        showToast('Book added successfully!', 'success');
        hideBookModal();
        loadBooks();
        
    } catch (error) {
        console.error('Error adding book:', error);
        showToast('Error adding book', 'error');
    } finally {
        hideLoading();
    }
}

// User management functions
function toggleUserStatus(userId) {
    showConfirmModal(
        'Block User',
        'Are you sure you want to block this user?',
        'fas fa-ban',
        () => handleUserStatusChange(userId, 'blocked')
    );
}

function changeUserRole(userId) {
    // Implementation for changing user role
    showToast('Feature coming soon', 'info');
}

async function handleUserStatusChange(userId, status) {
    try {
        showLoading();
        
        // Update user status in Firestore
        const userRef = doc(db, 'users', userId);
        await updateDoc(userRef, { status });
        
        showToast(`User ${status} successfully`, 'success');
        loadUsers();
        
    } catch (error) {
        console.error('Error updating user status:', error);
        showToast('Error updating user status', 'error');
    } finally {
        hideLoading();
    }
}

// Borrow management functions
function approveReturn(issueId) {
    showConfirmModal(
        'Approve Return',
        'Are you sure you want to approve this book return?',
        'fas fa-check',
        () => handleApproveReturn(issueId)
    );
}

async function handleApproveReturn(issueId) {
    try {
        showLoading();
        
        // Update issue with return date
        const issueRef = doc(db, 'issues', issueId);
        await updateDoc(issueRef, { 
            returnDate: new Date().toISOString(),
            status: 'returned'
        });
        
        // Update book availability
        const issueDoc = await getDocs(query(collection(db, 'issues'), where('__name__', '==', issueId)));
        if (!issueDoc.empty) {
            const bookId = issueDoc.docs[0].data().bookId;
            const bookRef = doc(db, 'books', bookId);
            await updateDoc(bookRef, { isAvailable: true });
        }
        
        showToast('Return approved successfully!', 'success');
        loadBorrowRequests();
        
    } catch (error) {
        console.error('Error approving return:', error);
        showToast('Error approving return', 'error');
    } finally {
        hideLoading();
    }
}

function viewIssueDetails(issueId) {
    // Implementation for viewing issue details
    showToast('Feature coming soon', 'info');
}

// Search and filter functions
function handleBookSearch(e) {
    const searchTerm = e.target.value.toLowerCase();
    // Implement book search logic
}

function handleBookFilter() {
    // Implement book filter logic
}

function handleUserSearch(e) {
    const searchTerm = e.target.value.toLowerCase();
    // Implement user search logic
}

function handleUserFilter() {
    // Implement user filter logic
}

function handleBorrowFilter() {
    // Implement borrow filter logic
}

// Export functions
async function exportReport(type) {
    try {
        showLoading();
        
        let data = [];
        let filename = '';
        
        switch (type) {
            case 'users':
                const usersSnapshot = await getDocs(collection(db, 'users'));
                data = usersSnapshot.docs.map(doc => ({
                    ID: doc.id,
                    Name: doc.data().name || 'N/A',
                    Email: doc.data().email || 'N/A',
                    Role: doc.data().role || 'N/A',
                    'Total Books Borrowed': doc.data().totalBooksBorrowed || 0,
                    'Created At': doc.data().createdAt ? new Date(doc.data().createdAt.toDate()).toLocaleDateString() : 'N/A'
                }));
                filename = 'users-report.csv';
                break;
                
            case 'books':
                const booksSnapshot = await getDocs(collection(db, 'books'));
                data = booksSnapshot.docs.map(doc => ({
                    ID: doc.id,
                    Title: doc.data().title || 'N/A',
                    Author: doc.data().author || 'N/A',
                    Genre: doc.data().genre || 'N/A',
                    Rating: doc.data().rating || 'N/A',
                    'Media Type': doc.data().mediaTag || 'N/A',
                    Available: doc.data().isAvailable ? 'Yes' : 'No',
                    'Created At': doc.data().createdAt ? new Date(doc.data().createdAt.toDate()).toLocaleDateString() : 'N/A'
                }));
                filename = 'books-report.csv';
                break;
                
            case 'borrows':
                const issuesSnapshot = await getDocs(collection(db, 'issues'));
                data = [];
                for (const doc of issuesSnapshot.docs) {
                    const issueData = doc.data();
                    const bookDoc = await getDocs(query(collection(db, 'books'), where('__name__', '==', issueData.bookId)));
                    const userDoc = await getDocs(query(collection(db, 'users'), where('__name__', '==', issueData.userId)));
                    
                    if (!bookDoc.empty && !userDoc.empty) {
                        const bookData = bookDoc.docs[0].data();
                        const userData = userDoc.docs[0].data();
                        
                        data.push({
                            ID: doc.id,
                            'Book Title': bookData.title || 'N/A',
                            'User Name': userData.name || 'N/A',
                            'Issue Date': new Date(issueData.issueDate).toLocaleDateString(),
                            'Due Date': new Date(issueData.dueDate).toLocaleDateString(),
                            'Return Date': issueData.returnDate ? new Date(issueData.returnDate).toLocaleDateString() : 'N/A',
                            Status: issueData.returnDate ? 'Returned' : 'Active'
                        });
                    }
                }
                filename = 'borrows-report.csv';
                break;
        }
        
        // Convert to CSV and download
        const csv = convertToCSV(data);
        downloadCSV(csv, filename);
        
        showToast(`${type.charAt(0).toUpperCase() + type.slice(1)} report exported successfully!`, 'success');
        
    } catch (error) {
        console.error('Error exporting report:', error);
        showToast('Error exporting report', 'error');
    } finally {
        hideLoading();
    }
}

// Utility functions
function convertToCSV(data) {
    if (data.length === 0) return '';
    
    const headers = Object.keys(data[0]);
    const csvRows = [headers.join(',')];
    
    for (const row of data) {
        const values = headers.map(header => {
            const value = row[header];
            return `"${value}"`;
        });
        csvRows.push(values.join(','));
    }
    
    return csvRows.join('\n');
}

function downloadCSV(csv, filename) {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    
    if (link.download !== undefined) {
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        link.setAttribute('download', filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
}

// Modal functions
function showConfirmModal(title, message, icon, onConfirm) {
    document.getElementById('confirm-title').textContent = title;
    document.getElementById('confirm-message').textContent = message;
    document.getElementById('confirm-icon').className = icon;
    
    document.getElementById('confirm-action-btn').onclick = onConfirm;
    document.getElementById('confirm-modal').classList.remove('hidden');
}

function hideAllModals() {
    document.querySelectorAll('.modal').forEach(modal => {
        modal.classList.add('hidden');
    });
}

// Toast functions
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    const icon = document.getElementById('toast-icon');
    const title = document.getElementById('toast-title');
    const messageEl = document.getElementById('toast-message');
    
    // Set icon and title based on type
    switch (type) {
        case 'success':
            icon.className = 'fas fa-check-circle text-green-500 text-xl mr-3';
            title.textContent = 'Success';
            break;
        case 'error':
            icon.className = 'fas fa-exclamation-circle text-red-500 text-xl mr-3';
            title.textContent = 'Error';
            break;
        case 'warning':
            icon.className = 'fas fa-exclamation-triangle text-yellow-500 text-xl mr-3';
            title.textContent = 'Warning';
            break;
        case 'info':
            icon.className = 'fas fa-info-circle text-blue-500 text-xl mr-3';
            title.textContent = 'Info';
            break;
    }
    
    messageEl.textContent = message;
    toast.classList.remove('hidden');
    
    // Auto-hide after 5 seconds
    setTimeout(() => {
        toast.classList.add('hidden');
    }, 5000);
}

// Loading functions
function showLoading() {
    elements.loadingOverlay.classList.remove('hidden');
}

function hideLoading() {
    elements.loadingOverlay.classList.add('hidden');
}

// Sidebar functions
function toggleSidebar() {
    elements.sidebar.classList.toggle('open');
}

// Time functions
function updateCurrentTime() {
    const now = new Date();
    elements.currentTime.textContent = now.toLocaleTimeString();
}

// Logout function
async function handleLogout() {
    try {
        await signOut(auth);
        window.location.href = 'index.html';
    } catch (error) {
        console.error('Error signing out:', error);
        showToast('Error signing out', 'error');
    }
}

// Debounce function
function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
        const later = () => {
            clearTimeout(timeout);
            func(...args);
        };
        clearTimeout(timeout);
        timeout = setTimeout(later, wait);
    };
}

// Global functions for onclick handlers
window.editBook = function(bookId) {
    // Implementation for editing book
    showToast('Edit feature coming soon', 'info');
};

window.deleteBook = function(bookId) {
    showConfirmModal(
        'Delete Book',
        'Are you sure you want to delete this book? This action cannot be undone.',
        'fas fa-trash',
        () => handleDeleteBook(bookId)
    );
};

async function handleDeleteBook(bookId) {
    try {
        showLoading();
        
        await deleteDoc(doc(db, 'books', bookId));
        
        showToast('Book deleted successfully!', 'success');
        loadBooks();
        
    } catch (error) {
        console.error('Error deleting book:', error);
        showToast('Error deleting book', 'error');
    } finally {
        hideLoading();
    }
}

// Initialize when DOM is loaded
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeAdmin);
} else {
    initializeAdmin();
}
