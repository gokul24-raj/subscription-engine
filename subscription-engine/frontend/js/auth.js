/**
 * Authentication JavaScript
 * Handles token management and user authentication state
 */

// API Base URL
const API_URL = '';

// Get stored token
function getToken() {
  return localStorage.getItem('token');
}

// Get stored user
function getUser() {
  const userStr = localStorage.getItem('user');
  return userStr ? JSON.parse(userStr) : null;
}

// Check if user is logged in
function isLoggedIn() {
  const token = getToken();
  const user = getUser();
  return token && user;
}

// Check if user is admin
function isAdmin() {
  const user = getUser();
  return user && user.role === 'admin';
}

// Logout function
function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  localStorage.removeItem('subscription');
  window.location.href = 'login.html';
}

// API request helper
async function apiRequest(endpoint, options = {}) {
  const token = getToken();
  
  const defaultOptions = {
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { 'Authorization': `Bearer ${token}` } : {})
    }
  };

  const mergedOptions = {
    ...defaultOptions,
    ...options,
    headers: {
      ...defaultOptions.headers,
      ...options.headers
    }
  };

  try {
    const response = await fetch(`${API_URL}${endpoint}`, mergedOptions);
    const data = await response.json();
    
    if (!response.ok) {
      if (response.status === 401) {
        // Token expired or invalid
        logout();
        throw new Error('Session expired. Please login again.');
      }
      throw new Error(data.message || 'Request failed');
    }
    
    return data;
  } catch (error) {
    console.error('API Request Error:', error);
    throw error;
  }
}

// Update UI with user info
function updateUserUI() {
  const user = getUser();
  if (!user) return;

  const avatarEl = document.getElementById('user-avatar');
  const nameEl = document.getElementById('user-name');
  const dashboardAvatar = document.getElementById('dashboard-avatar');
  const welcomeName = document.getElementById('welcome-name');

  if (avatarEl) {
    avatarEl.textContent = user.name.charAt(0).toUpperCase();
  }
  if (nameEl) {
    nameEl.textContent = user.name.split(' ')[0];
  }
  if (dashboardAvatar) {
    dashboardAvatar.textContent = user.name.charAt(0).toUpperCase();
  }
  if (welcomeName) {
    welcomeName.textContent = user.name.split(' ')[0];
  }
}

// Initialize auth on page load
document.addEventListener('DOMContentLoaded', function() {
  // Check if this page requires authentication
  const requiresAuth = !window.location.pathname.includes('login.html') && 
                       !window.location.pathname.includes('register.html') &&
                       !window.location.pathname.includes('index.html');

  if (requiresAuth && !isLoggedIn()) {
    window.location.href = 'login.html';
    return;
  }

  // Check admin access for admin pages
  if (window.location.pathname.includes('admin.html') && !isAdmin()) {
    window.location.href = 'dashboard.html';
    return;
  }

  // Update user UI
  updateUserUI();

  // Setup logout button
  const logoutBtn = document.getElementById('logout-btn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', function(e) {
      e.preventDefault();
      logout();
    });
  }
});

// Auto-refresh token (optional - for production)
setInterval(async () => {
  const token = getToken();
  if (token) {
    try {
      await apiRequest('/api/me');
    } catch (error) {
      // Token refresh failed, logout
      logout();
    }
  }
}, 30 * 60 * 1000); // Check every 30 minutes

