# Google Books API Setup Guide

## Overview

This guide will help you set up Google Books API integration with borrow/return functionality and reading progress tracking.

## Prerequisites

1. **Google Cloud Console Account**: You need a Google account
2. **Firebase Project**: Your existing Firebase project
3. **Backend Server**: Node.js backend running

## Step 1: Get Google Books API Key

### 1.1 Go to Google Cloud Console
- Visit [Google Cloud Console](https://console.cloud.google.com/)
- Sign in with your Google account

### 1.2 Create or Select Project
- Create a new project or select your existing Firebase project
- Make sure the project is active

### 1.3 Enable Google Books API
- In the left sidebar, click on "APIs & Services" > "Library"
- Search for "Google Books API"
- Click on "Google Books API" and then click "Enable"

### 1.4 Create API Key
- Go to "APIs & Services" > "Credentials"
- Click "Create Credentials" > "API Key"
- Copy the generated API key

## Step 2: Configure Backend

### 2.1 Update Configuration
Edit the `Backend/config.js` file and replace the placeholder:

```javascript
module.exports = {
    GOOGLE_BOOKS_API_KEY: 'YOUR_ACTUAL_API_KEY_HERE',
    // ... other config
};
```

### 2.2 Alternative: Use Environment Variable
Create a `.env` file in the Backend directory:

```bash
GOOGLE_BOOKS_API_KEY=your_actual_api_key_here
PORT=3000
```

## Step 3: Test the Integration

### 3.1 Start Backend Server
```bash
cd Backend
npm start
```

### 3.2 Test Google Books Search
- Open your frontend
- Switch to "Google Books" search source
- Search for a book title
- Verify that books are returned with content

## Features Available

### ✅ **Enhanced Google Books Search**
- Fetches actual book content when available
- Calculates estimated reading time
- Provides detailed book information

### ✅ **Borrow/Return System**
- Users can "borrow" Google Books (add to reading list)
- Return functionality removes books from reading list
- Prevents duplicate borrowing

### ✅ **Reading Progress Tracking**
- Tracks reading time and progress
- Integrates with existing reading progress charts
- Combines internal library and Google Books data

### ✅ **Content Display**
- Shows actual book content when available
- Fallback to preview links
- Graceful error handling for unavailable content

## API Endpoints

### Search Google Books
```
GET /api/google-books-search?q={search_term}
```

### Borrow Google Book
```
POST /api/user/borrow-google-book
Body: { bookId, title, author, genre, coverImageUrl, bookContent, contentUrl, source }
```

### Return Google Book
```
POST /api/user/return-google-book
Body: { readingListId }
```

### Get User Reading List
```
GET /api/user/reading-list
```

### Get Reading Progress
```
GET /api/user/reading-progress
```

## Troubleshooting

### Issue: "API_KEY_MISSING" Error
**Solution**: Ensure your Google Books API key is properly configured in `config.js` or `.env`

### Issue: No Book Content
**Solution**: Not all books have preview content available. This is normal for Google Books API.

### Issue: CORS Errors
**Solution**: Ensure your backend CORS configuration includes your frontend domain.

### Issue: Rate Limiting
**Solution**: Google Books API has rate limits. Implement caching if you hit limits.

## Security Notes

- Keep your API key secure and never commit it to version control
- Use environment variables in production
- Monitor API usage to stay within Google's limits
- The API key is only used server-side for security

## Next Steps

1. **Test the integration** with various book searches
2. **Customize the UI** to better display Google Books
3. **Implement caching** to improve performance
4. **Add analytics** to track Google Books usage

## Support

If you encounter issues:
1. Check the browser console for errors
2. Verify your API key is correct
3. Ensure the Google Books API is enabled
4. Check the backend server logs for detailed error messages
