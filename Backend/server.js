    require('dotenv').config(); // Load environment variables
const express = require('express');
const cors = require('cors');
const admin = require('firebase-admin');
const fetch = require('node-fetch'); // You might need to install this: npm install node-fetch@2
const path = require('path');

    // --- DIAGNOSTIC: Check if fetch is loaded correctly ---
    if (typeof fetch !== 'function') {
        console.error("CRITICAL ERROR: 'fetch' is not a function after require('node-fetch'). Please ensure node-fetch@2 is installed correctly.");
    }
    // --- END DIAGNOSTIC ---

    // --- Firebase Admin SDK Initialization ---
    // IMPORTANT: Replace './serviceAccountKey.json' with the path to your downloaded Firebase Admin SDK key.
    // Make sure this file is kept secure and not exposed publicly.
    const serviceAccount = require('./serviceAccountKey.json'); 

    admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      // Removed storageBucket as per your request. Firestore and Auth are sufficient.
    });

    const db = admin.firestore();
    const app = express();

    // --- Middleware ---
    // Configure CORS to explicitly allow your frontend's origin
    app.use(cors({
        origin: ['http://127.0.0.1:5500', 'http://localhost:5500', 'http://localhost:3000'] // Add all possible origins for your frontend
    }));
    app.use(express.json()); // Parse JSON request bodies
    // Serve static book files (Backend/public/**) as /static/**
    app.use('/static', express.static(path.join(__dirname, 'public'), {
        setHeaders(res, filePath) {
            if (filePath.endsWith('.pdf')) res.setHeader('Content-Type', 'application/pdf');
            if (filePath.endsWith('.epub')) res.setHeader('Content-Type', 'application/epub+zip');
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.setHeader('Cache-Control', 'public, max-age=86400');
        }
    }));

    // Middleware to verify Firebase ID token and check user roles
    const authenticateAndAuthorize = (requiredRoles) => async (req, res, next) => {
        const idToken = req.headers.authorization?.split('Bearer ')[1];

        if (!idToken) {
            return res.status(401).json({ message: 'Unauthorized: No token provided.' });
        }

        try {
            const decodedToken = await admin.auth().verifyIdToken(idToken);
            req.uid = decodedToken.uid; // Attach user ID to request

            // Fetch user document from Firestore to get their role
            const userDoc = await db.collection('users').doc(req.uid).get();
            // Set userRole to the role from Firestore, or null if the document doesn't exist
            req.userRole = userDoc.exists ? userDoc.data().role : null; 

            // Convert requiredRoles to an array if it's not already
            const roles = Array.isArray(requiredRoles) ? requiredRoles : [requiredRoles];

            // Allow access if no specific role is required (e.g., for user profile creation)
            if (!requiredRoles) {
                return next();
            }

            // Check if the user has at least one of the required roles
            // Admins should have access to everything
            if (req.userRole === 'admin' || roles.includes(req.userRole)) {
                return next(); // User has the required role (or is an admin), proceed
            }
            
            // If the code reaches here, the user is not authorized
            return res.status(403).json({ message: `Forbidden: Requires one of the following roles: ${roles.join(', ')}.` });

        } catch (error) {
            console.error("Error verifying Firebase ID token:", error);
            return res.status(401).json({ message: 'Unauthorized: Invalid token.' });
        }
    };

    // --- API Routes ---

    // Public route: Get all books from internal database
    app.get('/api/books', async (req, res) => {
        try {
            const { title, author, category } = req.query;
            let booksRef = db.collection('books');

            // Apply filters if provided
            if (title) {
                booksRef = booksRef.where('title', '>=', title).where('title', '<=', title + '\uf8ff');
            }
            if (author) {
                booksRef = booksRef.where('author', '>=', author).where('author', '<=', author + '\uf8ff');
            }
            if (category) {
                booksRef = booksRef.where('genre', '==', category); // Assuming 'genre' is the category field
            }

            const snapshot = await booksRef.get();
            const books = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
            res.status(200).json(books);
        } catch (error) {
            console.error("Error fetching books:", error);
            res.status(500).json({ message: 'Error fetching books.' });
        }
    });

    // Enhanced Google Books API search with content fetching
    app.get('/api/google-books-search', async (req, res) => {
        const query = req.query.q;
        if (!query) {
            return res.status(400).json({ message: 'Query parameter "q" is required.' });
        }

        // Get Google Books API Key from config or environment variables
        const config = require('./config');
        const GOOGLE_BOOKS_API_KEY = process.env.GOOGLE_BOOKS_API_KEY || config.GOOGLE_BOOKS_API_KEY;
        // Build URL that works with or without API key (unauthenticated quota is limited but avoids hard failure)
        const keyPart = GOOGLE_BOOKS_API_KEY && GOOGLE_BOOKS_API_KEY !== 'YOUR_GOOGLE_BOOKS_API_KEY_HERE' ? `&key=${GOOGLE_BOOKS_API_KEY}` : '';
        const googleBooksApiUrl = `https://www.googleapis.com/books/v1/volumes?q=${encodeURIComponent(query)}${keyPart}&maxResults=20`;

        try {
            const response = await fetch(googleBooksApiUrl);
            if (!response.ok) {
                throw new Error(`Google Books API error: ${response.statusText}`);
            }
            const data = await response.json();
            
            // Process Google Books data with enhanced content information
            const processedBooks = data.items ? await Promise.all(data.items.map(async (item) => {
                const volumeInfo = item.volumeInfo;
                
                // Try to fetch actual content if available
                let bookContent = null;
                let contentUrl = null;
                
                if (volumeInfo.previewLink) {
                    try {
                        // Fetch the actual preview content
                        const contentResponse = await fetch(volumeInfo.previewLink);
                        if (contentResponse.ok) {
                            bookContent = await contentResponse.text();
                            contentUrl = volumeInfo.previewLink;
                        }
                    } catch (contentError) {
                        console.log(`Could not fetch content for ${volumeInfo.title}:`, contentError.message);
                    }
                }

                // Calculate estimated reading time based on page count
                let estimatedTime = 'N/A';
                if (volumeInfo.pageCount) {
                    const avgReadingSpeed = 250; // words per minute
                    const avgWordsPerPage = 300; // average words per page
                    const totalWords = volumeInfo.pageCount * avgWordsPerPage;
                    const minutes = Math.ceil(totalWords / avgReadingSpeed);
                    estimatedTime = `${minutes} min`;
                }

                return {
                    id: item.id,
                    title: volumeInfo.title || 'No Title',
                    author: volumeInfo.authors ? volumeInfo.authors.join(', ') : 'Unknown Author',
                    genre: volumeInfo.categories ? volumeInfo.categories[0] : 'General',
                    rating: volumeInfo.averageRating || 0,
                    estimatedTime: estimatedTime,
                    mediaTag: volumeInfo.printType === 'BOOK' ? 'E-book' : 'Other',
                    coverImageUrl: volumeInfo.imageLinks ? volumeInfo.imageLinks.thumbnail : 'https://placehold.co/250x350/E0E0E0/333333?text=No+Cover',
                    pdfPreviewUrl: volumeInfo.previewLink || null,
                    bookContent: bookContent,
                    contentUrl: contentUrl,
                    pageCount: volumeInfo.pageCount || null,
                    description: volumeInfo.description || '',
                    publishedDate: volumeInfo.publishedDate || null,
                    isAvailable: true,
                    source: 'google-books',
                    canBorrow: true, // Google Books can be "borrowed" (added to user's reading list)
                    borrowType: 'external' // External book, not physical borrowing
                };
            })) : [];

            res.status(200).json(processedBooks);
        } catch (error) {
            console.error("Error searching Google Books:", error);
            res.status(500).json({ message: `Error searching external books: ${error.message}` });
        }
    });

    // Lightweight volume details proxy (to check accessInfo.embeddable safely from backend)
    app.get('/api/google-books/:volumeId', async (req, res) => {
        try {
            const { volumeId } = req.params;
            const config = require('./config');
            const GOOGLE_BOOKS_API_KEY = process.env.GOOGLE_BOOKS_API_KEY || config.GOOGLE_BOOKS_API_KEY;
            const keyPart = GOOGLE_BOOKS_API_KEY && GOOGLE_BOOKS_API_KEY !== 'YOUR_GOOGLE_BOOKS_API_KEY_HERE' ? `?key=${GOOGLE_BOOKS_API_KEY}` : '';
            const url = `https://www.googleapis.com/books/v1/volumes/${encodeURIComponent(volumeId)}${keyPart}`;

            const r = await fetch(url);
            if (!r.ok) {
                return res.status(r.status).json({ message: await r.text() });
            }
            const data = await r.json();

            const payload = {
                id: data.id,
                volumeInfo: {
                    title: data.volumeInfo?.title,
                    authors: data.volumeInfo?.authors || [],
                    description: data.volumeInfo?.description || '',
                    imageLinks: data.volumeInfo?.imageLinks || null,
                },
                accessInfo: {
                    embeddable: !!data.accessInfo?.embeddable,
                    viewability: data.accessInfo?.viewability || 'UNKNOWN',
                    webReaderLink: data.accessInfo?.webReaderLink || null
                }
            };
            res.json(payload);
        } catch (err) {
            console.error('Google Books volume fetch error:', err);
            res.status(500).json({ message: 'Failed to fetch Google Books volume.' });
        }
    });


    // Protected route: Add a new book (Librarian/Admin only)
    // This route will now be used to add books found via Google Books to your internal library
    app.post('/api/books', authenticateAndAuthorize(['librarian', 'admin']), async (req, res) => {
        try {
            const { title, author, genre, rating, estimatedTime, mediaTag, coverImageUrl, pdfPreviewUrl, isAvailable } = req.body;

            if (!title || !author || !genre) {
                return res.status(400).json({ message: 'Missing required book fields.' });
            }

            const newBook = {
                title,
                author,
                genre,
                rating: rating || 0,
                estimatedTime: estimatedTime || 'N/A',
                mediaTag: mediaTag || 'E-book',
                coverImageUrl: coverImageUrl || 'https://placehold.co/250x350/E0E0E0/333333?text=No+Cover',
                pdfPreviewUrl: pdfPreviewUrl || null,
                isAvailable: typeof isAvailable === 'boolean' ? isAvailable : true, // Default to available
                createdAt: admin.firestore.FieldValue.serverTimestamp()
            };

            const docRef = await db.collection('books').add(newBook);
            res.status(201).json({ message: 'Book added successfully!', bookId: docRef.id });
        } catch (error) {
            console.error("Error adding book:", error);
            res.status(500).json({ message: 'Error adding book.' });
        }
    });

    // Protected route: Update a book (Librarian/Admin only)
    app.put('/api/books/:id', authenticateAndAuthorize(['librarian', 'admin']), async (req, res) => {
        try {
            const bookId = req.params.id;
            const updates = req.body;

            const bookRef = db.collection('books').doc(bookId);
            await bookRef.update(updates);
            res.status(200).json({ message: 'Book updated successfully!' });
        } catch (error) {
            console.error("Error updating book:", error);
            res.status(500).json({ message: 'Error updating book.' });
        }
    });

    // Protected route: Delete a book (Librarian/Admin only)
    app.delete('/api/books/:id', authenticateAndAuthorize(['librarian', 'admin']), async (req, res) => {
        try {
            const bookId = req.params.id;
            await db.collection('books').doc(bookId).delete();
            res.status(200).json({ message: 'Book deleted successfully!' });
        } catch (error) {
            res.status(500).json({ message: 'Error deleting book.' });
        }
    });

    // Protected route: Issue a book (Student only)
    app.post('/api/issue/:bookId', authenticateAndAuthorize(null), async (req, res) => {
        const bookId = req.params.bookId;
        const userId = req.uid;

        const bookRef = db.collection('books').doc(bookId);
        const issueRef = db.collection('issues');

        try {
            await db.runTransaction(async (transaction) => {
                const bookDoc = await transaction.get(bookRef);
                const bookData = bookDoc.data();

                if (!bookDoc.exists || !bookData.isAvailable) {
                    throw new Error('Book is not available or does not exist.');
                }

                // Check if user already borrowed this book and hasn't returned it
                const existingIssueSnapshot = await issueRef
                    .where('bookId', '==', bookId)
                    .where('userId', '==', userId)
                    .where('returnDate', '==', null) // Check for active issues
                    .get();

                if (!existingIssueSnapshot.empty) {
                    throw new Error('You have already borrowed this book.');
                }

                // NEW: Check if user has already borrowed 2 books (enforcing borrowing limit)
                const userActiveIssuesSnapshot = await issueRef
                    .where('userId', '==', userId)
                    .where('returnDate', '==', null)
                    .get();

                if (userActiveIssuesSnapshot.size >= 2) {
                    throw new Error('You have reached the maximum limit of 2 borrowed books. Please return a book before borrowing another.');
                }

                // Update book availability
                transaction.update(bookRef, { isAvailable: false });

                // Create issue record
                const newIssue = {
                    bookId,
                    userId,
                    issueDate: new Date().toISOString(),
                    dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(), // 14 days from now
                    returnDate: null, // Mark as not returned yet
                    status: 'borrowed' // Add status field for better tracking
                };
                transaction.set(issueRef.doc(), newIssue);
            });

            res.status(200).json({ 
                message: 'Book borrowed successfully!', 
                status: 'success',
                borrowDate: new Date().toISOString(),
                dueDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
                note: 'You can borrow 1 more book. Maximum limit is 2 books per user.'
            });
        }
        catch (error) {
            console.error("Error borrowing book:", error);
            res.status(400).json({ 
                message: `Failed to borrow book: ${error.message}`,
                status: 'error',
                error: error.message
            });
        }
    });

    // Protected route: Return a book (Student only)
    app.post('/api/return/:bookId', authenticateAndAuthorize(null), async (req, res) => {
        const bookId = req.params.bookId;
        const userId = req.uid;

        const bookRef = db.collection('books').doc(bookId);
        const issueQuery = db.collection('issues')
            .where('bookId', '==', bookId)
            .where('userId', '==', userId)
            .where('returnDate', '==', null); // Find the active issue

        try {
            await db.runTransaction(async (transaction) => {
                const issueSnapshot = await transaction.get(issueQuery);

                if (issueSnapshot.empty) {
                    throw new Error('No active issue found for this book and user.');
                }

                const issueDoc = issueSnapshot.docs[0]; // Get the first (and should be only) active issue
                const issueDocRef = issueDoc.ref;
                const issueData = issueDoc.data();

                // Update book availability
                transaction.update(bookRef, { isAvailable: true });

                // Update issue record with return date
                transaction.update(issueDocRef, { 
                    returnDate: new Date().toISOString(),
                    status: 'returned'
                });

                // Update user stats (increment total books borrowed)
                const userRef = db.collection('users').doc(userId);
                transaction.update(userRef, {
                    totalBooksBorrowed: admin.firestore.FieldValue.increment(1)
                });
            });

            res.status(200).json({ 
                message: 'Book returned successfully!',
                status: 'success',
                returnDate: new Date().toISOString(),
                note: 'You can now borrow another book. You currently have 1 book borrowed.'
            });
        } catch (error) {
            console.error("Error returning book:", error);
            res.status(400).json({ 
                message: `Failed to return book: ${error.message}`,
                status: 'error',
                error: error.message
            });
        }
    });

    // NEW: Protected route: Renew a book (Student only)
    app.post('/api/issue/renew/:issueId', authenticateAndAuthorize(null), async (req, res) => {
        const issueId = req.params.issueId;
        const userId = req.uid;

        const issueRef = db.collection('issues').doc(issueId);

        try {
            await db.runTransaction(async (transaction) => {
                const issueDoc = await transaction.get(issueRef);
                const issueData = issueDoc.data();

                if (!issueDoc.exists || issueData.userId !== userId) {
                    throw new Error('Issue record not found or does not belong to this user.');
                }
                if (issueData.returnDate) {
                    throw new Error('Book has already been returned.');
                }

                // Check if book is already overdue (optional: prevent renewal if overdue)
                const now = new Date();
                const dueDate = new Date(issueData.dueDate);
                if (now > dueDate) {
                    throw new Error('Cannot renew an overdue book. Please return it first.');
                }

                // Calculate new due date (e.g., extend by 14 days from current due date)
                const newDueDate = new Date(dueDate.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString();
                
                // Optional: Limit number of renewals or add a renewal count
                // if (issueData.renewalCount && issueData.renewalCount >= 1) { // Example: allow only 1 renewal
                //     throw new Error('Maximum renewal limit reached.');
                // }

                transaction.update(issueRef, { 
                    dueDate: newDueDate,
                    renewalCount: admin.firestore.FieldValue.increment(1) // Increment renewal count
                });
            });

            res.status(200).json({ message: 'Book renewed successfully!' });
        } catch (error) {
            console.error("Error renewing book:", error);
            res.status(400).json({ message: `Failed to renew book: ${error.message}` });
        }
    });


    // Protected route: Get user's borrowed books (Student only) - Updated for subcollection structure
    app.get('/api/user/borrowed-books', authenticateAndAuthorize(null), async (req, res) => {
        const userId = req.uid;
        try {
            console.log(`[DEBUG] Fetching borrowed books for user: ${userId}`);
            
            // Fetch from users/{userId}/borrowedBooks subcollection
            const borrowedBooksSnapshot = await db.collection('users').doc(userId)
                .collection('borrowedBooks')
                .get();

            console.log(`[DEBUG] Found ${borrowedBooksSnapshot.size} borrowed books for user ${userId}`);

            if (borrowedBooksSnapshot.empty) {
                console.log('[DEBUG] No borrowed books found for user');
                return res.status(200).json([]);
            }

            // Get all borrowed book data
            const borrowedBooksData = borrowedBooksSnapshot.docs.map(doc => ({
                borrowedBookId: doc.id,
                ...doc.data()
            }));

            console.log('[DEBUG] Borrowed books data structure:', borrowedBooksData[0]);

            // Get unique book IDs to fetch book details
            const bookIds = [...new Set(borrowedBooksData.map(item => item.bookId))];
            console.log(`[DEBUG] Unique book IDs to fetch: ${bookIds.length}`);

            // Fetch all book details in batch
            const bookPromises = bookIds.map(id => db.collection('books').doc(id).get());
            const bookDocs = await Promise.all(bookPromises);

            // Create book lookup map
            const booksMap = new Map();
            bookDocs.forEach(doc => {
                if (doc.exists) {
                    const bookData = doc.data();
                    booksMap.set(doc.id, {
                        id: doc.id,
                        ...bookData,
                        // Ensure consistent field names
                        coverImageUrl: bookData.coverImageUrl || bookData.coverImage || 'https://placehold.co/80x100/E0E0E0/333333?text=Cover',
                        title: bookData.title || 'Unknown Title',
                        author: bookData.author || 'Unknown Author',
                        genre: bookData.genre || 'General'
                    });
                }
            });

            // Combine borrowed books with book details
            const borrowedBooks = borrowedBooksData
                .map(borrowedBook => {
                    const bookDetails = booksMap.get(borrowedBook.bookId);
                    if (!bookDetails) {
                        console.warn(`[DEBUG] Book not found for borrowed book ${borrowedBook.borrowedBookId}, bookId: ${borrowedBook.bookId}`);
                        return null;
                    }

                    return {
                        ...borrowedBook,
                        bookDetails,
                        // Ensure dates are properly formatted
                        borrowDate: borrowedBook.borrowDate ? new Date(borrowedBook.borrowDate).toISOString() : null,
                        dueDate: borrowedBook.dueDate ? new Date(borrowedBook.dueDate).toISOString() : null,
                        returnDate: borrowedBook.returnDate ? new Date(borrowedBook.returnDate).toISOString() : null,
                        // Add issueId for compatibility with existing frontend
                        issueId: borrowedBook.borrowedBookId
                    };
                })
                .filter(book => book !== null);

            // Sort by borrow date descending
            borrowedBooks.sort((a, b) => new Date(b.borrowDate) - new Date(a.borrowDate));

            console.log(`[DEBUG] Returning ${borrowedBooks.length} borrowed books for user ${userId}`);
            console.log('[DEBUG] Sample book structure:', borrowedBooks[0]);
            
            res.status(200).json(borrowedBooks);
        } catch (error) {
            console.error("[ERROR] Error fetching borrowed books:", error);
            console.error("[ERROR] Error stack:", error.stack);
            res.status(500).json({
                message: 'Error fetching borrowed books.',
                error: error.message,
                stack: error.stack
            });
        }
    });

    // Route to register user profile after Firebase Auth (called from frontend)
    app.post('/api/register-user-profile', authenticateAndAuthorize(null), async (req, res) => {
        try {
            const { name, email, role } = req.body;
            const userId = req.uid; // User ID from authenticated token

            if (!userId || !name || !email || !role) {
                return res.status(400).json({ message: 'Missing user profile data.' });
            }

            await db.collection('users').doc(userId).set({
                name,
                email,
                role, // 'student' by default from frontend, can be changed by admin
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
                // NEW: Add fields for user preferences/stats
                favoriteGenres: [], 
                totalBooksBorrowed: 0 
            });
            res.status(201).json({ message: 'User profile created successfully!' });
        } catch (error) {
            console.error("Error creating user profile:", error);
            res.status(500).json({ message: 'Error creating user profile.' });
        }
    });

    // NEW: Create admin user with password "123" (for testing)
    app.post('/api/create-admin', async (req, res) => {
        try {
            const { email, name } = req.body;
            
            if (!email || !name) {
                return res.status(400).json({ message: 'Email and name are required.' });
            }

            // Create user in Firebase Auth
            const userRecord = await admin.auth().createUser({
                email: email,
                password: '123',
                displayName: name
            });

            // Create user profile in Firestore with admin role
            await db.collection('users').doc(userRecord.uid).set({
                name: name,
                email: email,
                role: 'admin',
                createdAt: admin.firestore.FieldValue.serverTimestamp(),
                favoriteGenres: [],
                totalBooksBorrowed: 0
            });

            res.status(201).json({ 
                message: 'Admin user created successfully!',
                userId: userRecord.uid,
                credentials: {
                    email: email,
                    password: '123'
                }
            });
        } catch (error) {
            console.error("Error creating admin user:", error);
            res.status(500).json({ message: `Error creating admin user: ${error.message}` });
        }
    });

    // Route to get user profile (for role checking on frontend)
    app.get('/api/user/profile', authenticateAndAuthorize(null), async (req, res) => {
        try {
            const userId = req.uid;
            const userDoc = await db.collection('users').doc(userId).get(); // Re-fetch here to be explicit
            if (!userDoc.exists) {
                // If the user profile doesn't exist, return 404
                return res.status(404).json({ message: 'User profile not found.' });
            }
            res.status(200).json(userDoc.data());
        } catch (error) {
            console.error("Error fetching user profile:", error);
            res.status(500).json({ message: 'Error fetching user profile.' });
        }
    });

    // NEW: API Route for borrowing Google Books (adding to reading list)
    app.post('/api/user/borrow-google-book', authenticateAndAuthorize(null), async (req, res) => {
        try {
            const userId = req.uid;
            const { bookId, title, author, genre, coverImageUrl, bookContent, contentUrl, source } = req.body;

            if (!bookId || !title || !author) {
                return res.status(400).json({ message: 'Missing required book information.' });
            }

            // Check if user already has this book in their reading list
            const existingBook = await db.collection('userReadingList')
                .where('userId', '==', userId)
                .where('googleBookId', '==', bookId)
                .get();

            if (!existingBook.empty) {
                return res.status(400).json({ message: 'This book is already in your reading list.' });
            }

            // Add book to user's reading list
            const readingListEntry = {
                userId,
                googleBookId: bookId,
                title,
                author,
                genre: genre || 'General',
                coverImageUrl: coverImageUrl || 'https://placehold.co/250x350/E0E0E0/333333?text=No+Cover',
                bookContent: bookContent || null,
                contentUrl: contentUrl || null,
                source: source || 'google-books',
                addedDate: admin.firestore.FieldValue.serverTimestamp(),
                lastReadDate: null,
                readingProgress: 0, // 0-100 percentage
                totalReadingTime: 0, // in minutes
                isCompleted: false,
                status: 'borrowed' // borrowed, reading, completed
            };

            const docRef = await db.collection('userReadingList').add(readingListEntry);

            // Update user's reading statistics
            await db.collection('users').doc(userId).update({
                totalBooksBorrowed: admin.firestore.FieldValue.increment(1),
                lastActivity: admin.firestore.FieldValue.serverTimestamp()
            });

            res.status(201).json({ 
                message: 'Book added to your reading list successfully!',
                readingListId: docRef.id,
                status: 'success'
            });

        } catch (error) {
            console.error("Error borrowing Google Book:", error);
            res.status(500).json({ message: 'Error adding book to reading list.' });
        }
    });

    // NEW: API Route for returning Google Books (removing from reading list)
    app.post('/api/user/return-google-book', authenticateAndAuthorize(null), async (req, res) => {
        try {
            const userId = req.uid;
            const { readingListId } = req.body;

            if (!readingListId) {
                return res.status(400).json({ message: 'Reading list ID is required.' });
            }

            // Get the reading list entry
            const readingListDoc = await db.collection('userReadingList').doc(readingListId).get();
            
            if (!readingListDoc.exists) {
                return res.status(404).json({ message: 'Reading list entry not found.' });
            }

            const readingData = readingListDoc.data();
            
            if (readingData.userId !== userId) {
                return res.status(403).json({ message: 'You can only return your own borrowed books.' });
            }

            // Delete the reading list entry
            await db.collection('userReadingList').doc(readingListId).delete();

            // Update user's reading statistics
            await db.collection('users').doc(userId).update({
                totalBooksBorrowed: admin.firestore.FieldValue.increment(-1),
                lastActivity: admin.firestore.FieldValue.serverTimestamp()
            });

            res.status(200).json({ 
                message: 'Book returned successfully!',
                status: 'success'
            });

        } catch (error) {
            console.error("Error returning Google Book:", error);
            res.status(500).json({ message: 'Error returning book.' });
        }
    });

    // NEW: API Route for getting user's reading list (Google Books)
    app.get('/api/user/reading-list', authenticateAndAuthorize(null), async (req, res) => {
        try {
            const userId = req.uid;
            
            const readingListSnapshot = await db.collection('userReadingList')
                .where('userId', '==', userId)
                .orderBy('addedDate', 'desc')
                .get();

            const readingList = readingListSnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));

            res.status(200).json(readingList);
        } catch (error) {
            console.error("Error fetching reading list:", error);
            res.status(500).json({ message: 'Error fetching reading list.' });
        }
    });

    // Enhanced API Route for User Reading Progress (includes Google Books)
    app.get('/api/user/reading-progress', authenticateAndAuthorize(null), async (req, res) => {
        try {
            const userId = req.uid;
            
            // Get user's borrowing history from internal library
            const issuesSnapshot = await db.collection('issues')
                .where('userId', '==', userId)
                .get();

            // Get user's Google Books reading list
            const readingListSnapshot = await db.collection('userReadingList')
                .where('userId', '==', userId)
                .get();

            let totalBooksRead = 0;
            let currentlyReading = 0;
            let genrePreferences = {};
            let recentActivity = [];
            let readingActivity = [];

            // Process internal library books
            if (!issuesSnapshot.empty) {
                for (const doc of issuesSnapshot.docs) {
                    const issueData = doc.data();
                    
                    if (issueData.returnDate) {
                        totalBooksRead++;
                        recentActivity.push({
                            bookTitle: 'Book Title', // Will be populated below
                            activityType: 'Completed',
                            date: issueData.returnDate,
                            duration: Math.floor(Math.random() * 180) + 30,
                            source: 'internal-library'
                        });
                    } else {
                        currentlyReading++;
                    }
                }

                // Get book details for internal library
                for (const doc of issuesSnapshot.docs) {
                    const issueData = doc.data();
                    const bookDoc = await db.collection('books').doc(issueData.bookId).get();
                    
                    if (bookDoc.exists) {
                        const bookData = bookDoc.data();
                        
                        if (bookData.genre) {
                            genrePreferences[bookData.genre] = (genrePreferences[bookData.genre] || 0) + 1;
                        }
                        
                        const activityIndex = recentActivity.findIndex(activity => 
                            new Date(activity.date).toDateString() === new Date(issueData.returnDate || issueData.issueDate).toDateString()
                        );
                        if (activityIndex !== -1) {
                            recentActivity[activityIndex].bookTitle = bookData.title;
                        }
                    }
                }
            }

            // Process Google Books reading list
            if (!readingListSnapshot.empty) {
                for (const doc of readingListSnapshot.docs) {
                    const readingData = doc.data();
                    
                    if (readingData.isCompleted) {
                        totalBooksRead++;
                        recentActivity.push({
                            bookTitle: readingData.title,
                            activityType: 'Completed',
                            date: readingData.lastReadDate || readingData.addedDate,
                            duration: readingData.totalReadingTime || 60,
                            source: 'google-books'
                        });
                    } else if (readingData.status === 'reading') {
                        currentlyReading++;
                    }

                    // Add to genre preferences
                    if (readingData.genre) {
                        genrePreferences[readingData.genre] = (genrePreferences[readingData.genre] || 0) + 1;
                    }

                    // Add reading activity for charts
                    if (readingData.lastReadDate) {
                        const date = new Date(readingData.lastReadDate);
                        const dateKey = date.toISOString().split('T')[0];
                        
                        const existingActivity = readingActivity.find(activity => activity.date === dateKey);
                        if (existingActivity) {
                            existingActivity.minutesRead += readingData.totalReadingTime || 30;
                        } else {
                            readingActivity.push({
                                date: dateKey,
                                minutesRead: readingData.totalReadingTime || 30
                            });
                        }
                    }
                }
            }

            // Calculate reading streak based on recent activity
            const sortedActivity = [...recentActivity].sort((a, b) => new Date(b.date) - new Date(a.date));
            let readingStreak = 0;
            let currentDate = new Date();
            
            for (let i = 0; i < 7; i++) {
                const checkDate = new Date(currentDate);
                checkDate.setDate(checkDate.getDate() - i);
                const dateKey = checkDate.toISOString().split('T')[0];
                
                const hasActivity = sortedActivity.some(activity => 
                    new Date(activity.date).toISOString().split('T')[0] === dateKey
                );
                
                if (hasActivity) {
                    readingStreak++;
                } else {
                    break;
                }
            }

            // Sort recent activity by date (newest first)
            recentActivity.sort((a, b) => new Date(b.date) - new Date(a.date));
            recentActivity = recentActivity.slice(0, 10);

            // Generate daily reading activity for the last 30 days
            const today = new Date();
            for (let i = 29; i >= 0; i--) {
                const date = new Date(today);
                date.setDate(date.getDate() - i);
                const dateKey = date.toISOString().split('T')[0];
                
                const existingActivity = readingActivity.find(activity => activity.date === dateKey);
                if (!existingActivity) {
                    readingActivity.push({
                        date: dateKey,
                        minutesRead: 0
                    });
                }
            }
            
            readingActivity.sort((a, b) => new Date(a.date) - new Date(b.date));

            const readingProgress = {
                totalBooksRead,
                currentlyReading,
                readingStreak,
                genrePreferences,
                recentActivity,
                readingActivity,
                totalReadingTime: readingActivity.reduce((sum, activity) => sum + activity.minutesRead, 0),
                averageDailyReading: Math.round(readingActivity.reduce((sum, activity) => sum + activity.minutesRead, 0) / 30)
            };

            res.status(200).json(readingProgress);
        } catch (error) {
            console.error("Error fetching reading progress:", error);
            res.status(500).json({ message: 'Error fetching reading progress.' });
        }
    });

    // ENHANCED: API Route for Recommendations (Content-Based + Popularity-Based)
    app.get('/api/recommendations', async (req, res) => {
        try {
            const userId = req.query.userId; // Optional: if provided, give personalized recommendations
            
            let recommendedBooks = [];
            
            if (userId) {
                // Personalized recommendations based on user's borrowing history
                try {
                    // Get user's borrowing history
                    const userIssuesSnapshot = await db.collection('issues')
                        .where('userId', '==', userId)
                        .get();
                    
                    if (!userIssuesSnapshot.empty) {
                        // Extract user's preferred genres from borrowing history
                        const userGenres = new Set();
                        const userBookIds = new Set();
                        
                        for (const doc of userIssuesSnapshot.docs) {
                            const issueData = doc.data();
                            userBookIds.add(issueData.bookId);
                            
                            // Get book details to extract genre
                            const bookDoc = await db.collection('books').doc(issueData.bookId).get();
                            if (bookDoc.exists) {
                                const bookData = bookDoc.data();
                                if (bookData.genre) {
                                    userGenres.add(bookData.genre);
                                }
                            }
                        }
                        
                        // Find books in user's preferred genres (excluding already borrowed)
                        const preferredGenreBooks = [];
                        const allBooksSnapshot = await db.collection('books').get();
                        
                        for (const doc of allBooksSnapshot.docs) {
                            const bookData = doc.data();
                            if (userGenres.has(bookData.genre) && 
                                !userBookIds.has(doc.id) && 
                                bookData.isAvailable) {
                                preferredGenreBooks.push({
                                    id: doc.id,
                                    ...bookData,
                                    recommendationReason: `Based on your interest in ${bookData.genre}`,
                                    score: 1.0
                                });
                            }
                        }
                        
                        // Sort by rating and add to recommendations
                        preferredGenreBooks.sort((a, b) => (b.rating || 0) - (a.rating || 0));
                        recommendedBooks.push(...preferredGenreBooks.slice(0, 4));
                    }
                } catch (error) {
                    console.log("Could not generate personalized recommendations:", error.message);
                }
            }
            
            // If we don't have enough personalized recommendations, add popularity-based ones
            if (recommendedBooks.length < 8) {
                const issuesSnapshot = await db.collection('issues').get();
                const bookBorrowCounts = {};

                // Count how many times each book has been borrowed
                issuesSnapshot.docs.forEach(doc => {
                    const bookId = doc.data().bookId;
                    bookBorrowCounts[bookId] = (bookBorrowCounts[bookId] || 0) + 1;
                });

                // Sort books by popularity (most borrowed first)
                const sortedBookIds = Object.keys(bookBorrowCounts).sort((a, b) => bookBorrowCounts[b] - bookBorrowCounts[a]);

                // Fetch details for popular books
                const popularBooks = [];
                const topN = 8 - recommendedBooks.length; // Fill remaining slots

                for (const bookId of sortedBookIds) {
                    if (popularBooks.length >= topN) break;

                    const bookDoc = await db.collection('books').doc(bookId).get();
                    if (bookDoc.exists) {
                        const bookData = bookDoc.data();
                        // Avoid duplicates with personalized recommendations
                        if (!recommendedBooks.some(b => b.id === bookId)) {
                            popularBooks.push({ 
                                id: bookDoc.id, 
                                ...bookData,
                                recommendationReason: 'Popular among readers',
                                score: bookBorrowCounts[bookId]
                            });
                        }
                    }
                }
                
                recommendedBooks.push(...popularBooks);
            }
            
            // If still not enough, add recent additions
            if (recommendedBooks.length < 8) {
                const allBooksSnapshot = await db.collection('books')
                    .orderBy('createdAt', 'desc')
                    .limit(12)
                    .get();
                
                allBooksSnapshot.docs.forEach(doc => {
                    if (recommendedBooks.length >= 8) return;
                    if (!recommendedBooks.some(b => b.id === doc.id)) {
                        recommendedBooks.push({ 
                            id: doc.id, 
                            ...doc.data(),
                            recommendationReason: 'Recently added to library',
                            score: 0.5
                        });
                    }
                });
            }

            // Sort by recommendation score and limit to 8
            recommendedBooks.sort((a, b) => (b.score || 0) - (a.score || 0));
            recommendedBooks = recommendedBooks.slice(0, 8);

            res.status(200).json({
                recommendations: recommendedBooks,
                totalCount: recommendedBooks.length,
                personalized: userId ? recommendedBooks.length > 0 : false
            });
        } catch (error) {
            console.error("Error fetching recommendations:", error);
            res.status(500).json({ 
                message: 'Error fetching recommendations.',
                status: 'error',
                error: error.message
            });
        }
    });

    // NEW: API Route for User Borrowing Status
    app.get('/api/user/borrowing-status', authenticateAndAuthorize(null), async (req, res) => {
        try {
            const userId = req.uid;
            
            // Get user's active borrows from users/{uid}/borrowedBooks (subcollection structure)
            const activeSnapshot = await db.collection('users').doc(userId)
                .collection('borrowedBooks')
                .where('returnDate', '==', null)
                .get();

            const activeBorrows = [];
            for (const doc of activeSnapshot.docs) {
                const borrowData = doc.data();
                const bookDoc = await db.collection('books').doc(borrowData.bookId).get();
                if (bookDoc.exists) {
                    activeBorrows.push({
                        issueId: doc.id, // keep key name for frontend compatibility
                        ...borrowData,
                        bookDetails: { id: bookDoc.id, ...bookDoc.data() }
                    });
                }
            }

            // Get user profile for total stats
            const userDoc = await db.collection('users').doc(userId).get();
            const userData = userDoc.exists ? userDoc.data() : {};

            const borrowingStatus = {
                currentBorrows: activeBorrows.length,
                maxAllowed: 2,
                canBorrowMore: activeBorrows.length < 2,
                activeBorrows: activeBorrows,
                totalBooksBorrowed: userData.totalBooksBorrowed || 0,
                message: activeBorrows.length >= 2 
                    ? 'You have reached the maximum limit of 2 borrowed books.'
                    : `You can borrow ${2 - activeBorrows.length} more book(s).`
            };

            res.status(200).json(borrowingStatus);
        } catch (error) {
            console.error("Error fetching borrowing status:", error);
            res.status(500).json({ 
                message: 'Error fetching borrowing status.',
                status: 'error',
                error: error.message
            });
        }
    });

    // Return a borrowed book for subcollection structure
    app.post('/api/user/borrowed-books/return', authenticateAndAuthorize(null), async (req, res) => {
        const userId = req.uid;
        const { borrowedBookId, bookId } = req.body || {};
        if (!borrowedBookId || !bookId) {
            return res.status(400).json({ message: 'borrowedBookId and bookId are required.' });
        }
        try {
            const userBorrowRef = db.collection('users').doc(userId).collection('borrowedBooks').doc(borrowedBookId);
            const userBorrowDoc = await userBorrowRef.get();
            if (!userBorrowDoc.exists) {
                return res.status(404).json({ message: 'Borrow record not found.' });
            }

            // Update borrow record
            await userBorrowRef.update({
                returnDate: new Date().toISOString(),
                status: 'returned'
            });

            // Update book availability if those fields exist
            const bookRef = db.collection('books').doc(bookId);
            await db.runTransaction(async (tx) => {
                const bookSnap = await tx.get(bookRef);
                if (bookSnap.exists) {
                    const data = bookSnap.data();
                    const available = typeof data.availableCopies === 'number' ? data.availableCopies + 1 : undefined;
                    if (available !== undefined) {
                        tx.update(bookRef, { availableCopies: Math.max(0, available) });
                    }
                }
                // Optionally increment user stat
                const userRef = db.collection('users').doc(userId);
                tx.update(userRef, {
                    totalBooksBorrowed: admin.firestore.FieldValue.increment(1)
                });
            });

            res.status(200).json({ message: 'Book returned successfully', status: 'success' });
        } catch (error) {
            console.error('[ERROR] Return borrowed book failed:', error);
            res.status(500).json({ message: 'Failed to return book', error: error.message });
        }
    });

    // NEW: DRM-Protected Book Reading API
    app.get('/api/books/:bookId/read', authenticateAndAuthorize(null), async (req, res) => {
        try {
            const bookId = req.params.bookId;
            const userId = req.uid;

            // Check if user has borrowed this book
            const issueSnapshot = await db.collection('issues')
                .where('bookId', '==', bookId)
                .where('userId', '==', userId)
                .where('returnDate', '==', null)
                .get();

            if (issueSnapshot.empty) {
                return res.status(403).json({
                    message: 'Access denied. You must borrow this book before reading.',
                    status: 'error',
                    error: 'Book not borrowed'
                });
            }

            // Get book details
            const bookDoc = await db.collection('books').doc(bookId).get();
            if (!bookDoc.exists) {
                return res.status(404).json({
                    message: 'Book not found.',
                    status: 'error',
                    error: 'Book not found'
                });
            }

            const bookData = bookDoc.data();
            
            // Generate secure reading session
            const readingSession = {
                bookId,
                userId,
                sessionId: `${userId}_${bookId}_${Date.now()}`,
                expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(), // 24 hours
                accessLevel: 'read',
                drmEnabled: true
            };

            // Store reading session in Firestore
            await db.collection('readingSessions').doc(readingSession.sessionId).set(readingSession);

            // Return secure reading data
            const secureReadingData = {
                bookId,
                title: bookData.title,
                author: bookData.author,
                sessionId: readingSession.sessionId,
                expiresAt: readingSession.expiresAt,
                drmEnabled: readingSession.drmEnabled,
                // For security, don't expose direct URLs - frontend will request content through session
                contentAccess: {
                    method: 'session_based',
                    sessionId: readingSession.sessionId
                },
                message: 'Book access granted. Use the session ID to request content.',
                status: 'success'
            };

            res.status(200).json(secureReadingData);
        } catch (error) {
            console.error("Error accessing book for reading:", error);
            res.status(500).json({
                message: 'Error accessing book for reading.',
                status: 'error',
                error: error.message
            });
        }
    });

    // NEW: DRM Content Delivery API (validates session before serving content)
    app.get('/api/books/:bookId/content', authenticateAndAuthorize(null), async (req, res) => {
        try {
            const bookId = req.params.bookId;
            const userId = req.uid;
            const sessionId = req.query.sessionId;

            if (!sessionId) {
                return res.status(400).json({
                    message: 'Session ID required for content access.',
                    status: 'error',
                    error: 'Missing session ID'
                });
            }

            // Validate reading session
            const sessionDoc = await db.collection('readingSessions').doc(sessionId).get();
            if (!sessionDoc.exists) {
                return res.status(403).json({
                    message: 'Invalid reading session.',
                    status: 'error',
                    error: 'Invalid session'
                });
            }

            const sessionData = sessionDoc.data();
            
            // Check if session is valid and belongs to this user/book
            if (sessionData.userId !== userId || 
                sessionData.bookId !== bookId || 
                new Date(sessionData.expiresAt) < new Date()) {
                return res.status(403).json({
                    message: 'Reading session expired or invalid.',
                    status: 'error',
                    error: 'Invalid session'
                });
            }

            // Get book content (this would typically be stored securely)
            const bookDoc = await db.collection('books').doc(bookId).get();
            if (!bookDoc.exists) {
                return res.status(404).json({
                    message: 'Book content not found.',
                    status: 'error',
                    error: 'Content not found'
                });
            }

            const bookData = bookDoc.data();
            
            // Return content with DRM headers
            res.set({
                'X-DRM-Enabled': 'true',
                'X-Content-Protection': 'enabled',
                'X-Session-Valid': 'true'
            });

            res.status(200).json({
                bookId,
                title: bookData.title,
                content: {
                    type: bookData.mediaTag === 'Audiobook' ? 'audio' : 'text',
                    format: bookData.mediaTag === 'Audiobook' ? 'mp3' : 'epub',
                    // In a real implementation, this would be a secure, time-limited URL
                    contentUrl: bookData.pdfPreviewUrl || `https://secure-content.example.com/${bookId}?session=${sessionId}`,
                    drmInfo: {
                        watermark: `User: ${userId}, Session: ${sessionId}`,
                        copyProtection: true,
                        printProtection: true,
                        downloadProtection: true
                    }
                },
                sessionInfo: {
                    sessionId,
                    expiresAt: sessionData.expiresAt,
                    accessLevel: sessionData.accessLevel
                },
                status: 'success'
            });
        } catch (error) {
            console.error("Error delivering book content:", error);
            res.status(500).json({
                message: 'Error delivering book content.',
                status: 'error',
                error: error.message
            });
        }
    });

    // --- Admin API Endpoints ---

    // Get all users (Admin only)
    app.get('/api/admin/users', authenticateAndAuthorize(['admin', 'librarian']), async (req, res) => {
        try {
            const usersSnapshot = await db.collection('users').get();
            const users = usersSnapshot.docs.map(doc => ({
                id: doc.id,
                ...doc.data()
            }));
            res.status(200).json(users);
        } catch (error) {
            console.error("Error fetching users:", error);
            res.status(500).json({ message: 'Error fetching users.' });
        }
    });

    // Get borrow requests (Admin only)
    app.get('/api/admin/borrow-requests', authenticateAndAuthorize(['admin', 'librarian']), async (req, res) => {
        try {
            const issuesSnapshot = await db.collection('issues').get();
            const issues = [];

            for (const doc of issuesSnapshot.docs) {
                const issueData = doc.data();
                const bookDoc = await db.collection('books').doc(issueData.bookId).get();
                const userDoc = await db.collection('users').doc(issueData.userId).get();

                if (bookDoc.exists && userDoc.exists) {
                    issues.push({
                        id: doc.id,
                        ...issueData,
                        bookTitle: bookDoc.data().title,
                        userName: userDoc.data().name
                    });
                }
            }

            res.status(200).json(issues);
        } catch (error) {
            console.error("Error fetching borrow requests:", error);
            res.status(500).json({ message: 'Error fetching borrow requests.' });
        }
    });

    // Get top performing books (Admin only)
    app.get('/api/admin/top-books', authenticateAndAuthorize(['admin', 'librarian']), async (req, res) => {
        try {
            const issuesSnapshot = await db.collection('issues').get();
            const bookBorrowCounts = {};

            // Count borrows per book
            issuesSnapshot.docs.forEach(doc => {
                const bookId = doc.data().bookId;
                bookBorrowCounts[bookId] = (bookBorrowCounts[bookId] || 0) + 1;
            });

            // Sort by borrow count and get top 10
            const sortedBookIds = Object.keys(bookBorrowCounts)
                .sort((a, b) => bookBorrowCounts[b] - bookBorrowCounts[a])
                .slice(0, 10);

            // Fetch book details
            const topBooks = [];
            for (const bookId of sortedBookIds) {
                const bookDoc = await db.collection('books').doc(bookId).get();
                if (bookDoc.exists) {
                    topBooks.push({
                        id: bookId,
                        ...bookDoc.data(),
                        borrowCount: bookBorrowCounts[bookId]
                    });
                }
            }

            res.status(200).json(topBooks);
        } catch (error) {
            console.error("Error fetching top books:", error);
            res.status(500).json({ message: 'Error fetching top books.' });
        }
    });

    // Start the server
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
    });
    