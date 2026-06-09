import { database } from './firebase.js';
import {
    ref,
    set,
    get,
    update,
    onValue,
    onChildAdded,
    query,
    orderByChild,
    equalTo,
    push
} from 'https://www.gstatic.com/firebasejs/10.7.1/firebase-database.js';

const USERS_REF = ref(database, 'users');
const REDEEM_REQUESTS_REF = ref(database, 'redeemRequests');

// --- User Data Functions ---

export async function getUser(uid) {
    const userRef = ref(database, `users/${uid}`);
    try {
        const snapshot = await get(userRef);
        return snapshot.exists() ? snapshot.val() : null;
    } catch (error) {
        console.error('Error fetching user data:', error.message);
        throw error;
    }
}

export async function createUserProfile(uid, email, username, displayName = '') {
    const newUserRef = ref(database, `users/${uid}`);
    const createdAt = new Date().toISOString();
    const profileData = {
        uid: uid,
        username: username || displayName || email.split('@')[0] || 'User',
        email: email,
        coins: 0,
        diamonds: 0,
        createdAt: createdAt,
        lastDailyRewardClaim: null
    };
    try {
        await set(newUserRef, profileData);
        console.log('User profile created successfully');
        return profileData;
    } catch (error) {
        console.error('Error creating user profile:', error.message);
        throw error;
    }
}

export async function updateUserData(uid, data) {
    const userRef = ref(database, `users/${uid}`);
    try {
        await update(userRef, data);
        console.log('User data updated successfully');
    } catch (error) {
        console.error('Error updating user data:', error.message);
        throw error;
    }
}

export function listenUserData(uid, callback) {
    const userRef = ref(database, `users/${uid}`);
    return onValue(userRef, (snapshot) => {
        if (snapshot.exists()) {
            callback(snapshot.val());
        } else {
            callback(null);
        }
    }, (error) => {
        console.error('Error listening to user data:', error.message);
    });
}

// --- Redeem Request Functions ---

export async function createRedeemRequest(uid, email, coinsUsed, amount) {
    const newRequestRef = push(REDEEM_REQUESTS_REF);
    const createdAt = new Date().toISOString();
    const requestData = {
        uid: uid,
        email: email,
        coinsUsed: coinsUsed,
        amount: amount, // e.g., 10 Rupees
        status: 'pending',
        createdAt: createdAt
    };
    try {
        await set(newRequestRef, requestData);
        console.log('Redeem request created successfully:', newRequestRef.key);
        return requestData;
    } catch (error) {
        console.error('Error creating redeem request:', error.message);
        throw error;
    }
}

export function getUserRedeemRequests(uid, callback) {
    const requestsQuery = query(REDEEM_REQUESTS_REF, orderByChild('uid'), equalTo(uid));
    const unsubscribe = onChildAdded(requestsQuery, (snapshot) => {
        if (snapshot.exists()) {
            callback(snapshot.key, snapshot.val());
        }
    }, (error) => {
        console.error('Error listening to user redeem requests:', error.message);
    });
    // For onChildAdded, we usually also need to fetch existing ones or use onValue for a collection
    // For simplicity, onChildAdded will catch new ones. To get historical, fetch first then listen.
    return unsubscribe;
}

export async function getAllUserRedeemRequests(uid) {
    const requestsQuery = query(REDEEM_REQUESTS_REF, orderByChild('uid'), equalTo(uid));
    try {
        // onValue is better for fetching existing data + listening
        return new Promise((resolve, reject) => {
            onValue(requestsQuery, (snapshot) => {
                const requests = [];
                snapshot.forEach((childSnapshot) => {
                    requests.push({ id: childSnapshot.key, ...childSnapshot.val() });
                });
                resolve(requests);
            }, (error) => {
                console.error('Error fetching user redeem requests:', error.message);
                reject(error);
            }, { onlyOnce: true }); // onlyOnce: true to fetch once for initial load
        });
    } catch (error) {
        console.error('Error fetching user redeem requests:', error.message);
        throw error;
    }
}

// --- Utility Functions ---

export async function deductCoins(uid, amountToDeduct) {
    const userRef = ref(database, `users/${uid}/coins`);
    try {
        const snapshot = await get(userRef);
        if (!snapshot.exists()) {
            throw new Error('User coins not found.');
        }
        const currentCoins = snapshot.val();
        if (currentCoins < amountToDeduct) {
            throw new Error('Insufficient coins.');
        }
        const newCoins = currentCoins - amountToDeduct;
        await update(ref(database, `users/${uid}`), { coins: newCoins });
        return newCoins;
    } catch (error) {
        console.error('Error deducting coins:', error.message);
        throw error;
    }
}

export async function deductDiamonds(uid, amountToDeduct) {
    const userRef = ref(database, `users/${uid}/diamonds`);
    try {
        const snapshot = await get(userRef);
        if (!snapshot.exists()) {
            throw new Error('User diamonds not found.');
        }
        const currentDiamonds = snapshot.val();
        if (currentDiamonds < amountToDeduct) {
            throw new Error('Insufficient diamonds.');
        }
        const newDiamonds = currentDiamonds - amountToDeduct;
        await update(ref(database, `users/${uid}`), { diamonds: newDiamonds });
        return newDiamonds;
    } catch (error) {
        console.error('Error deducting diamonds:', error.message);
        throw error;
    }
}

export async function addCoins(uid, amountToAdd) {
    const userRef = ref(database, `users/${uid}/coins`);
    try {
        const snapshot = await get(userRef);
        const currentCoins = snapshot.exists() ? snapshot.val() : 0;
        const newCoins = currentCoins + amountToAdd;
        await update(ref(database, `users/${uid}`), { coins: newCoins });
        return newCoins;
    } catch (error) {
        console.error('Error adding coins:', error.message);
        throw error;
    }
}

export async function addDiamonds(uid, amountToAdd) {
    const userRef = ref(database, `users/${uid}/diamonds`);
    try {
        const snapshot = await get(userRef);
        const currentDiamonds = snapshot.exists() ? snapshot.val() : 0;
        const newDiamonds = currentDiamonds + amountToAdd;
        await update(ref(database, `users/${uid}`), { diamonds: newDiamonds });
        return newDiamonds;
    } catch (error) {
        console.error('Error adding diamonds:', error.message);
        throw error;
    }
}

export async function updateLastDailyRewardClaim(uid) {
    const timestamp = new Date().toISOString();
    return updateUserData(uid, { lastDailyRewardClaim: timestamp });
}
