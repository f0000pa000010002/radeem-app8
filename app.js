// Import necessary modules
import { auth } from './firebase.js';
import { checkAuthStatusAndRedirect } from './auth.js';
import { getUser, updateUserData, listenUserData, createRedeemRequest, getAllUserRedeemRequests, deductDiamonds, addCoins, deductCoins, updateLastDailyRewardClaim } from './database.js';

// --- Globals and Constants ---
const PRIMARY_COLOR = '#3498db';
const ACCENT_COLOR = '#f39c12';
const BACKGROUND_COLOR = '#f8f9fa';
const TEXT_COLOR = '#333';
const CARD_BG_COLOR = '#ffffff';
const GLASS_BG_COLOR = 'rgba(255, 255, 255, 0.15)';
const GLASS_BORDER_COLOR = 'rgba(255, 255, 255, 0.2)';
const MYSTERY_BOX_COST = 19;
const MYSTERY_BOX_REWARD_COINS = 190;
const REDEEM_COIN_COST = 900;
const REDEEM_RUPEE_AMOUNT = 10;

// --- Utility Functions ---

function showNotification(message, type = 'info') { // 'info', 'success', 'error'
    const notificationContainer = document.getElementById('notification-container');
    if (!notificationContainer) return;

    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    notificationContainer.appendChild(notification);

    setTimeout(() => {
        notification.remove();
    }, 5000);
}

function showLoadingSpinner(targetElementId) {
    const targetElement = document.getElementById(targetElementId);
    if (!targetElement) return;

    const spinner = document.createElement('div');
    spinner.className = 'spinner-overlay';
    spinner.innerHTML = '<div class="spinner"></div>';
    targetElement.appendChild(spinner);
}

function hideLoadingSpinner(targetElementId) {
    const targetElement = document.getElementById(targetElementId);
    if (targetElement) {
        const spinnerOverlay = targetElement.querySelector('.spinner-overlay');
        if (spinnerOverlay) {
            spinnerOverlay.remove();
        }
    }
}

function animateElement(element, animationClass) {
    element.classList.add(animationClass);
    element.addEventListener('animationend', () => {
        element.classList.remove(animationClass);
    }, { once: true });
}

function updateBalanceUI(coins, diamonds) {
    const coinBalanceEl = document.getElementById('coin-balance');
    const diamondBalanceEl = document.getElementById('diamond-balance');
    if (coinBalanceEl) {
        coinBalanceEl.textContent = coins !== undefined ? coins.toLocaleString() : '0';
    }
    if (diamondBalanceEl) {
        diamondBalanceEl.textContent = diamonds !== undefined ? diamonds.toLocaleString() : '0';
    }
}

function updateUIWithUserData(userData) {
    if (!userData) return;

    updateBalanceUI(userData.coins, userData.diamonds);

    const usernameEl = document.getElementById('user-profile-name');
    if (usernameEl) usernameEl.textContent = userData.username;

    const userEmailEl = document.getElementById('user-profile-email');
    if (userEmailEl) userEmailEl.textContent = userData.email;

    const joinDateEl = document.getElementById('user-profile-join-date');
    if (joinDateEl) {
        const date = new Date(userData.createdAt);
        joinDateEl.textContent = date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    }

    const avatarEl = document.getElementById('user-avatar');
    if (avatarEl) {
        avatarEl.src = userData.avatarUrl || `https://via.placeholder.com/50/cccccc/333333?text=${encodeURIComponent(userData.username ? userData.username[0].toUpperCase() : 'U')}`;
        avatarEl.alt = `${userData.username}'s avatar`;
    }

    // Update dashboard elements
    const dashboardUsernameEl = document.getElementById('dashboard-username');
    if (dashboardUsernameEl) dashboardUsernameEl.textContent = userData.username;

    const dashboardAvatarEl = document.getElementById('dashboard-avatar');
    if (dashboardAvatarEl) {
        dashboardAvatarEl.src = userData.avatarUrl || `https://via.placeholder.com/50/cccccc/333333?text=${encodeURIComponent(userData.username ? userData.username[0].toUpperCase() : 'U')}`;
        dashboardAvatarEl.alt = `${userData.username}'s avatar`;
    }

    // Daily Progress (example: enable/disable claim button)
    const dailyRewardButton = document.getElementById('claim-daily-reward-btn');
    if (dailyRewardButton) {
        if (userData.lastDailyRewardClaim) {
            const lastClaimDate = new Date(userData.lastDailyRewardClaim);
            const now = new Date();
            const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);

            if (lastClaimDate > twentyFourHoursAgo) {
                dailyRewardButton.disabled = true;
                dailyRewardButton.textContent = 'Claim Tomorrow';
                dailyRewardButton.classList.add('disabled');
                // TODO: Show countdown
            } else {
                dailyRewardButton.disabled = false;
                dailyRewardButton.textContent = 'Claim Daily Reward';
                dailyRewardButton.classList.remove('disabled');
            }
        } else {
            dailyRewardButton.disabled = false;
            dailyRewardButton.textContent = 'Claim Daily Reward';
            dailyRewardButton.classList.remove('disabled');
        }
    }
}

// --- Page Specific Initialization ---

async function initDashboardPage() {
    const user = auth.currentUser;
    if (!user) return; // Should be handled by checkAuthStatusAndRedirect

    const unsubscribe = listenUserData(user.uid, (userData) => {
        if (userData) {
            updateUIWithUserData(userData);
            // Initialize dashboard specific elements if any
            setupDailyRewardClaim(user.uid, userData);
        }
    });
    // Store unsubscribe for cleanup if necessary, e.g. when navigating away in SPA
    window.pageUnsubscribers = { dashboard: unsubscribe };
}

async function initProfilePage() {
    const user = auth.currentUser;
    if (!user) return;

    const unsubscribe = listenUserData(user.uid, (userData) => {
        if (userData) {
            updateUIWithUserData(userData);
            setupProfileEditing(user.uid);
            // Fetch and display redeem history
            loadRedeemHistory(user.uid);
        }
    });
    window.pageUnsubscribers = { profile: unsubscribe };
}

async function initRedeemPage() {
    const user = auth.currentUser;
    if (!user) return;

    const unsubscribe = listenUserData(user.uid, (userData) => {
        if (userData) {
            updateUIWithUserData(userData);
            setupRedeemForm(user.uid, userData.email, userData.coins);
        }
    });
    window.pageUnsubscribers = { redeem: unsubscribe };
    // Load redeem history initially
    loadRedeemHistory(user.uid);
}

// Placeholder for Earn Page logic (Watch Ads)
function initEarnPage() {
    setupWatchAdButton();
}

) {
    const claimButton = document.getElementById('claim-daily-reward-btn');
    if (!claimButton) return;

    claimButton.addEventListener('click', async () => {
        if (claimButton.disabled) return;

        claimButton.disabled = true;
        claimButton.textContent = 'Claiming...';
        claimButton.classList.add('disabled');
        showNotification('Claiming daily reward...', 'info');

        try {
            await updateLastDailyRewardClaim(uid);
            await addDiamonds(uid, 1);
            showNotification('+1 Diamond Claimed!', 'success');
            // Reward';
            claimButton.classList.remove('disabled');
            // Re-enable if it fails, so user can try again
            const now = new Date();
            const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
            if (userData && userData.lastDailyRewardClaim) {
                const lastClaimDate = new Date(userData.lastDailyRewardClaim);
                if (lastClaimDate > twentyFourHoursAgo) {
                    claimButton.textContent = 'Claim Tomorrow';
                }
            }
        }
    });
}

function setupWatchAdButton() {
    const watchAdButton = document.getElementById('watch-ad-btn');
    const adLoadingSpinner = document.getElementById('ad-loading-spinner');
    const rewardDisplay = document.getElementById('ad-reward-display');
    const adContainer = document.getElementById('ad-container'); // Element to show/hide loading/reward

    if (!watchAdButton || !adContainer) return;

    watchAdButton.addEventListener('click', async () => {
        const user = auth.currentUser;
        if (!user) {
            showNotification('You must be logged in to watch ads.', 'error');
            return;
        }

        watchAdButton.disabled = true;
        watchAdButton.style.display = 'none';
        if (adLoadingSpinner) adLoadingSpinner.style.display = 'block';
        if (rewardDisplay) rewardDisplay.style.display = 'none';
        adContainer.classList.add('loading');

        // Simulate ad watching process
        setTimeout(async () => {
            try {
                // In a real app, this would involve ad SDK integration
                console.log('Ad watched successfully. Awarding diamond.');
                await addDiamonds(user.uid, 1);
                showNotification('+1 Diamond Awarded!', 'success');

                if (adLoadingSpinner) adLoadingSpinner.style.display = 'none';
                if (rewardDisplay) {
                    rewardDisplay.textContent = '+1 Diamond';
                    rewardDisplay.style.display = 'block';
                    animateElement(rewardDisplay, 'bounce-in');
                }
                adContainer.classList.remove('loading');

                // Hide reward message after a few seconds
                setTimeout(() => {
                    if (rewardDisplay) rewardDisplay.style.display = 'none';
                    watchAdButton.style.display = 'block'; // Show button again
                    watchAdButton.disabled = false;
                    adContainer.classList.remove('loading');
                }, 3000);

            } catch (error) {
                showNotification(`Failed to award diamond: ${error.message}`, 'error');
                if (adLoadingSpinner) adLoadingSpinner.style.display = 'none';
                watchAdButton.style.display = 'block'; // Show button again
                watchAdButton.disabled = false;
                adContainer.classList.remove('loading');
            }
        }, 5000); // Simulate 5 seconds of ad viewing
    });
}

function setupMysteryBoxOpening() {
    const openBoxButtons = document.querySelectorAll('.open-mystery-box-btn');
    const user = auth.currentUser;
    if (!user) return;

    // Listener for user data to update UI and button states
    const unsubscribe = listenUserData(user.uid, (userData) => {
        if (userData) {
            updateBalanceUI(userData.coins, userData.diamonds);
            // Enable/disable buttons based on diamond balance
            openBoxButtons.forEach(btn => {
                const boxContainer = btn.closest('.mystery-box-card');
                if (boxContainer) {
                    const requiredDiamonds = parseInt(boxContainer.dataset.cost || '0', 10);
                    if (userData.diamonds >= requiredDiamonds) {
                        btn.disabled = false;
                        btn.textContent = `Open (${requiredDiamonds} Diamonds)`;
                        btn.classList.remove('disabled');
                    } else {
                        btn.disabled = true;
                        btn.textContent = `Need ${requiredDiamonds} Diamonds`;
                        btn.classList.add('disabled');
                    }
                }
            });
        }
    });
    window.pageUnsubscribers = { ...window.pageUnsubscribers, mysteryBox: unsubscribe };

    openBoxButtons.forEach(button => {
        button.addEventListener('click', async () => {
            const boxContainer = button.closest('.mystery-box-card');
            if (!boxContainer) return;

            const cost = parseInt(boxContainer.dataset.cost, 10);
            const rewardCoins = parseInt(boxContainer.dataset.rewardCoins, 10);

            if (isNaN(cost) || isNaN(rewardCoins)) {
                showNotification('Invalid box configuration.', 'error');
                return;
            }

            button.disabled = true;
            button.textContent = 'Opening...';
            button.classList.add('disabled');

            // Start complex animation sequence
            showNotification('Opening mystery box...', 'info');
            const boxVisual = boxContainer.querySelector('.mystery-box-visual');
            if (boxVisual) {
                animateElement(boxVisual, 'shake');
                // Add more animations like glow, particles...
                boxVisual.classList.add('opening');
            }

            try {
                await deductDiamonds(user.uid, cost);
                await addCoins(user.uid, rewardCoins);
                showNotification(`You got ${rewardCoins} Coins!`, 'success');

                // After deduction and addition, UI will update via listener
                // Show reward reveal effect
                if (boxVisual) {
                    boxVisual.classList.add('opened');
                    // Clean up classes after animation
                    boxVisual.addEventListener('animationend', () => {
                        boxVisual.classList.remove('opening', 'opened', 'shake');
                        // Add particle burst effect here if desired
                    }, { once: true });
                }

            } catch (error) {
                showNotification(`Failed to open box: ${error.message}`, 'error');
                // Revert button state and animation
                button.disabled = false;
                button.textContent = `Open (${cost} Diamonds)`;
                button.classList.remove('disabled');
                if (boxVisual) {
                    boxVisual.classList.remove('opening', 'opened', 'shake');
                }
            }
        });
    });
}

function setupRedeemForm(uid, email, currentCoins) {
    const redeemForm = document.getElementById('redeem-form');
    const redeemAmountInput = document.getElementById('redeem-amount'); // Implicitly 10 Rupees for 900 Coins
    const redeemButton = document.getElementById('redeem-button');
    const redeemStatusMessage = document.getElementById('redeem-status-message');

    if (!redeemForm || !redeemButton || !redeemAmountInput) return;

    const updateRedeemButtonState = () => {
        const coinsNeeded = REDEEM_COIN_COST;
        if (currentCoins >= coinsNeeded) {
            redeemButton.disabled = false;
            redeemButton.textContent = `Redeem for ${REDEEM_RUPEE_AMOUNT} Rupees (${coinsNeeded} Coins)`;
            redeemButton.classList.remove('disabled');
            if (redeemStatusMessage) redeemStatusMessage.textContent = '';
        } else {
            redeemButton.disabled = true;
            redeemButton.textContent = `Need ${coinsNeeded} Coins`;
            redeemButton.classList.add('disabled');
            if (redeemStatusMessage) redeemStatusMessage.textContent = `You need ${coinsNeeded} coins to redeem for ${REDEEM_RUPEE_AMOUNT} Rupees.`;
        }
    };

    updateRedeemButtonState(); // Initial state

    redeemForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (redeemButton.disabled) return;

        redeemButton.disabled = true;
        redeemButton.textContent = 'Processing...';
        redeemButton.classList.add('disabled');
        if (redeemStatusMessage) redeemStatusMessage.textContent = 'Processing your request...';

        try {
            await deductCoins(uid, REDEEM_COIN_COST);
            await createRedeemRequest(uid, email, REDEEM_COIN_COST, REDEEM_RUPEE_AMOUNT);
            showNotification('Redeem request submitted!', 'success');
            if (redeemStatusMessage) redeemStatusMessage.textContent = 'Your request has been submitted and is pending approval.';
            // UI update for coins will be handled by listener
            updateRedeemButtonState(); // Update button state after deduction

        } catch (error) {
            showNotification(`Redeem failed: ${error.message}`, 'error');
            if (redeemStatusMessage) redeemStatusMessage.textContent = `Error: ${error.message}`;
            // Revert button state
            updateRedeemButtonState(); // Re-evaluate state after error
        }
    });
}

async function loadRedeemHistory(uid) {
    const historyList = document.getElementById('redeem-history-list');
    if (!historyList) return;

    historyList.innerHTML = '<div class="spinner-overlay"><div class="spinner"></div></div>'; // Show loading

    try {
        const requests = await getAllUserRedeemRequests(uid);
        historyList.innerHTML = ''; // Clear loading spinner

        if (requests.length === 0) {
            historyList.innerHTML = '<p class="no-history">No redeem requests found.</p>';
            return;
        }

        requests.forEach(req => {
            const listItem = document.createElement('div');
            listItem.className = 'history-item';
            const createdAtDate = new Date(req.createdAt);
            const formattedDate = createdAtDate.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });

            listItem.innerHTML = `
                <div class="history-detail">
                    <span class="history-amount">₹${req.amount}</span>
                    <span class="history-status status-${req.status}">${req.status.charAt(0).toUpperCase() + req.status.slice(1)}</span>
                </div>
                <div class="history-meta">
                    <span class="history-date">${formattedDate}</span>
                    <span class="history-coins">${req.coinsUsed} Coins Used</span>
                </div>
            `;
            historyList.appendChild(listItem);
        });
    } catch (error) {
        console.error('Failed to load redeem history:', error);
        historyList.innerHTML = '<p class="error-message">Failed to load history. Please try again later.</p>';
    }
}

function setupProfileEditing(uid) {
    const profileForm = document.getElementById('profile-edit-form');
    const usernameInput = document.getElementById('profile-username-input');
    const saveProfileButton = document.getElementById('save-profile-btn');

    if (!profileForm || !usernameInput || !saveProfileButton) return;

    // Pre-fill form with current data from listener
    const currentUserData = window.currentUserData; // Assuming this is set by listener
    if (currentUserData) {
        usernameInput.value = currentUserData.username;
    }

    profileForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (saveProfileButton.disabled) return;

        const newUsername = usernameInput.value.trim();
        if (!newUsername) {
            showNotification('Username cannot be empty.', 'error');
            return;
        }

        saveProfileButton.disabled = true;
        saveProfileButton.textContent = 'Saving...';
        showNotification('Updating profile...', 'info');

        try {
            await updateUserData(uid, { username: newUsername });
            showNotification('Profile updated successfully!', 'success');
        } catch (error) {
            showNotification(`Failed to update profile: ${error.message}`, 'error');
        } finally {
            saveProfileButton.disabled = false;
            saveProfileButton.textContent = 'Save Changes';
        }
    });
}

// --- Bottom Navigation ---

function setupBottomNavigation(user) {
    if (!user) return;

    const navLinks = document.querySelectorAll('.bottom-nav a');
    const currentPage = window.location.pathname.split('/').pop();

    navLinks.forEach(link => {
        const linkHref = link.getAttribute('href');
        if (linkHref && linkHref.includes(currentPage)) {
            link.classList.add('active');
        } else {
            link.classList.remove('active');
        }

        // Ensure links are correctly routed
        link.addEventListener('click', (e) => {
            // Prevent default if we are managing routing client-side
            // For now, simple redirects are fine
            // e.g., if (e.target.closest('a')?.classList.contains('nav-link')) { e.preventDefault(); } 
        });
    });
}

// --- Core App Initialization ---

async function initApp() {
    // Check authentication status and redirect if necessary
    const user = await checkAuthStatusAndRedirect();

    if (user) {
        // User is logged in, proceed with page-specific initialization
        const pageId = document.body.id;
        if (!pageId) {
            console.error("Body element must have an ID for page initialization.");
            return;
        }

        // Load common data and setup
        const unsubscribeUser = listenUserData(user.uid, (userData) => {
            if (userData) {
                window.currentUserData = userData; // Make userData globally accessible for the page
                updateUIWithUserData(userData);
                setupBottomNavigation(user); // Setup nav based on user status

                // Call page-specific init functions
                switch (pageId) {
                    case 'dashboard-page':
                        initDashboardPage();
                        break;
                    case 'profile-page':
                        initProfilePage();\n                        break;
                    case 'mystery-box-page': // Assuming mystery box page has id 'mystery-box-page'
                        initMysteryBoxPage();
                        break;
                    // Add other pages here
                    default:
                        console.warn(`No specific initialization found for page: ${pageId}`);
                }
            }
        });
        // Store the main listener for cleanup on potential future SPA-like navigations or manual unsubscription
        window.pageUnsubscribers = { ...window.pageUnsubscribers, userListener: unsubscribeUser };
    }
}

// --- Event Listeners ---

document.addEventListener('DOMContentLoaded', initApp);

// Handle logout button if it exists globally or on specific pages
document.addEventListener('click', (event) => {
    if (event.target.matches('#logout-button') || event.target.closest('#logout-button')) {
        event.preventDefault();
        auth.logoutUser(); // Assuming auth.js exports logoutUser
    }
});

// --- Mystery Box Particle Animation (Example - can be expanded) ---
function createParticle(x, y, parentElement) {
    const particle = document.createElement('div');
    particle.className = 'particle';
    particle.style.left = `${x}px`;
    particle.style.top = `${y}px`;
    parentElement.appendChild(particle);

    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 3 + 1;
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;
    const duration = Math.random() * 1 + 0.5;

    particle.style.setProperty('--vx', vx);
    particle.style.setProperty('--vy', vy);
    particle.style.animationDuration = `${duration}s`;

    particle.addEventListener('animationend', () => {
        particle.remove();
    }, { once: true });
}

function startParticleBurst(event, parentElement) {
    const rect = parentElement.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    const numParticles = 50;
    for (let i = 0; i < numParticles; i++) {
        createParticle(x, y, parentElement);
    }
}

// Add this to setupMysteryBoxOpening if you want particles on click
// if (boxVisual) {
//     boxVisual.addEventListener('click', (e) => {
//         startParticleBurst(e, boxVisual);
//     });
// }
