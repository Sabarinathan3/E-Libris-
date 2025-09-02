# Admin User Setup Guide

## Default Admin Credentials

The system uses a single admin account with the following credentials:

- **Email**: `sabarik312007@gmail.com`
- **Password**: `3127admin`
- **Role**: `admin`

## Setup Instructions

### 1. Create the Admin User

Run the following command in the Backend directory to create the default admin user:

```bash
cd Backend
node create-admin-user.js
```

This script will:
- Create the admin user in Firebase Authentication
- Create the admin profile in Firestore with the correct role
- Handle cases where the user already exists

### 2. Start the Backend Server

```bash
cd Backend
npm start
```

### 3. Start the Frontend

Open the Frontend folder in your browser or use a local server.

### 4. Login as Admin

1. Click the "Admin Login" button in the navigation
2. Enter the credentials:
   - Email: `sabarik312007@gmail.com`
   - Password: `3127admin`
3. Click "Admin Login"

## Features Available to Admin

Once logged in as admin, you will have access to:

- **Admin Dashboard**: Overview of books, users, and borrowing statistics
- **Manage Books**: Add, edit, and delete books from the library
- **Manage Users**: View and manage user accounts
- **Borrow Requests**: Monitor and manage book borrowing requests
- **Reports & Analytics**: View detailed reports and charts

## Troubleshooting

If you encounter issues:

1. **User already exists**: The script will automatically check and update the user's role to admin
2. **Authentication errors**: Ensure your Firebase configuration is correct
3. **Role issues**: The script will automatically fix role assignments
4. **Email verification**: The admin user's email is automatically verified during setup
5. **Profile completion**: The admin user's display name is automatically set

## Security Notes

- The admin credentials are hardcoded for this specific implementation
- In a production environment, consider using environment variables for sensitive data
- The admin user has full access to all system features
- The password was extended to meet Firebase's minimum 6-character requirement
