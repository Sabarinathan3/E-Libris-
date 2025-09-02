// Configuration file for API keys and settings
// Copy this file to config.local.js and add your actual API keys

module.exports = {
    // Google Books API Configuration
    GOOGLE_BOOKS_API_KEY: process.env.GOOGLE_BOOKS_API_KEY || 'YOUR_GOOGLE_BOOKS_API_KEY_HERE',
    
    // Server Configuration
    PORT: process.env.PORT || 3000,
    
    // Reading Progress Configuration
    READING_SESSION_DURATION: 24 * 60 * 60 * 1000, // 24 hours in milliseconds
    
    // Book Content Configuration
    MAX_CONTENT_LENGTH: 1000000, // 1MB max content size
    SUPPORTED_CONTENT_TYPES: ['text/plain', 'text/html', 'application/pdf']
};
