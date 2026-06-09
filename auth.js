import { auth } from './firebase.js';
import { 
    createUserWithEmailAndPassword, 
    signInWithEmailAndPassword, 
    GoogleAuthProvider, 
    signInWithPopup, 
    signOut, 
    onAuthStateChanged, 
    sendPasswordResetEmail 
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js';

import { getUser, createUserProfile } from './database.js';

const googleProvider = new GoogleAuthProvider();

// --- Authentication Functions ---

export async function registerUser(email, password, username) {
    try {
        const userCredential = await createUserWithEmailAndPassword(auth, email, password);
        const user = userCredential.user;
        await createUserProfile(user.uid, email, username);
        console.log('User registered and profile created:', user.uid);
        return user;
    } catch (error) {
        console.error('Registration Error:', error.message);
        throw error;
    }
}

export async function loginUser(email, password) {
    try {
        const userCredential = await signInWithEmailAndPassword(auth, email, password);
        console.log('User logged in:', userCredential.user.uid);
        return userCredential.user;
    } catch (error) {
        console.error('Login Error:', error.message);
        throw error;
    }
}

export async function loginWithGoogle() {
    try {
        const result = await signInWithPopup(auth, googleProvider);
        const user = result.user;
        // Check if user profile exists, if not, create it
        const userData = await getUser(user.uid);
        if (!userData) {
            await createUserProfile(user.uid, user.email, user.displayName || 'New User');
            console.log('User profile created after Google Sign-In:', user.uid);
        } else {
             console.log('Existing user logged in via Google:', user.uid);
        }
        return user;
    } catch (error) {
        console.error('Google Sign-In Error:', error.message);
        throw error;
    }
}

export async function logoutUser() {
    try {
        await signOut(auth);
        console.log('User logged out.');
        window.location.href = '/login.html'; // Redirect to login page
    } catch (error) {
        console.error('Logout Error:', error.message);
        throw error;
    }
}

export async function resetPassword(email) {
    try {
        await sendPasswordResetEmail(auth, email);
        console.log('Password reset email sent.');
        return true;
    } catch (error) {
        console.error('Password Reset Error:', error.message);
        throw error;
    }
}

// --- Auth State Management ---

// Redirects based on auth state and current page
export function checkAuthStatusAndRedirect() {
    return new Promise((resolve) => {
        const unsubscribe = onAuthStateChanged(auth, async (user) => {
            const currentPage = window.location.pathname.split('/').pop();
            const authPages = ['login.html', 'register.html', 'forgot-password.html'];
            const isAuthPage = authPages.includes(currentPage);

            if (user) {
                // User is logged in
                if (isAuthPage) {
                    // If on an auth page, redirect to dashboard
                    window.location.href = '/dashboard.html';
                }
                resolve(user); // Resolve with user object for authenticated pages
            } else {
                // User is not logged in
                if (!isAuthPage) {
                    // If not on an auth page, redirect to login
                    window.location.href = '/login.html';
                }
                resolve(null); // Resolve with null for auth pages
            }
            unsubscribe(); // Stop listening after the first check
        });
    });
}

// This listener can be used globally if needed, but checkAuthStatusAndRedirect is more direct for page loads.
// export const onAuthStateChangedListener = (callback) => {
//     return onAuthStateChanged(auth, callback);
// };
