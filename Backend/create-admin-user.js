
const admin = require('firebase-admin');
const serviceAccount = require('./serviceAccountKey.json');

// Initialize Firebase Admin SDK
admin.initializeApp({
  credential: admin.credential.cert(serviceAccount),
});

const db = admin.firestore();

async function createDefaultAdmin() {
  try {
    const email = 'sabarik312007@gmail.com';
    const password = '3127admin'; // Extended to meet Firebase requirements
    const name = 'Admin User';

    console.log('Creating default admin user...');

    // Create user in Firebase Auth
    const userRecord = await admin.auth().createUser({
      email: email,
      password: password,
      displayName: name,
      emailVerified: true
    });

    console.log('User created in Firebase Auth:', userRecord.uid);

    // Create user profile in Firestore with admin role
    await db.collection('users').doc(userRecord.uid).set({
      name: name,
      email: email,
      role: 'admin',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      favoriteGenres: [],
      totalBooksBorrowed: 0
    });

    console.log('Admin profile created in Firestore');

    console.log('\n✅ Default Admin User Created Successfully!');
    console.log('📧 Email:', email);
    console.log('🔑 Password:', password);
    console.log('👤 Name:', name);
    console.log('🔐 Role: admin');
    console.log('\nYou can now log in using these credentials in the admin login form.');
    console.log('\nNote: The password was extended to meet Firebase requirements.');

  } catch (error) {
    if (error.code === 'auth/email-already-exists') {
      console.log('⚠️  Admin user already exists. Checking if profile is correct...');
      
      try {
        // Get the existing user
        const userRecord = await admin.auth().getUserByEmail('sabarik312007@gmail.com');
        
        // Check if admin profile exists in Firestore
        const userDoc = await db.collection('users').doc(userRecord.uid).get();
        
        if (userDoc.exists) {
          const userData = userDoc.data();
          if (userData.role === 'admin') {
            console.log('✅ Admin user already exists and has correct role');
            console.log('📧 Email: sabarik312007@gmail.com');
            console.log('🔑 Password: 3127admin');
            console.log('👤 Role: admin');
          } else {
            console.log('⚠️  User exists but role is not admin. Updating...');
            await db.collection('users').doc(userRecord.uid).update({
              role: 'admin'
            });
            console.log('✅ Role updated to admin');
          }
        } else {
          console.log('⚠️  User exists in Auth but not in Firestore. Creating profile...');
          await db.collection('users').doc(userRecord.uid).set({
            name: 'Admin User',
            email: 'sabarik312007@gmail.com',
            role: 'admin',
            createdAt: admin.firestore.FieldValue.serverTimestamp(),
            favoriteGenres: [],
            totalBooksBorrowed: 0
          });
          console.log('✅ Admin profile created in Firestore');
        }
      } catch (profileError) {
        console.error('Error checking/updating admin profile:', profileError);
      }
    } else {
      console.error('❌ Error creating admin user:', error);
    }
  } finally {
    process.exit(0);
  }
}

createDefaultAdmin();
