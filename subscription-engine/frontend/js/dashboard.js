/**
 * Dashboard JavaScript
 * Handles user dashboard functionality
 */

// Load dashboard data
async function loadDashboard() {
  try {
    const data = await apiRequest('/api/dashboard');
    
    if (data.success) {
      updateDashboard(data.data);
    }
  } catch (error) {
    console.error('Error loading dashboard:', error);
    showAlert('Failed to load dashboard data', 'error');
  }
}

// Update dashboard UI with data
function updateDashboard(data) {
  // Update subscription info
  const subscription = data.subscription;
  const userTier = data.user_tier;
  
  if (subscription) {
    document.getElementById('current-plan').textContent = subscription.plan_name + ' Plan';
    document.getElementById('plan-description').textContent = 
      `$${subscription.price}/${subscription.billing_cycle || 'month'}`;
    
    // Update icon based on plan
    const planIcon = document.getElementById('plan-icon');
    planIcon.className = 'subscription-icon ' + userTier;
    planIcon.innerHTML = '<i class="fas fa-crown"></i>';
    
    // Update days remaining
    const daysRemaining = document.getElementById('days-remaining');
    const expiryDiv = document.getElementById('subscription-expiry');
    
    if (subscription.days_remaining !== undefined) {
      daysRemaining.textContent = subscription.days_remaining;
      if (subscription.days_remaining <= 7) {
        expiryDiv.classList.add('warning');
      }
    } else {
      daysRemaining.textContent = '∞';
    }
  } else {
    document.getElementById('current-plan').textContent = 'Free Plan';
    document.getElementById('plan-description').textContent = 'Limited access to content';
  }
  
  // Update stats
  if (data.content_stats) {
    document.getElementById('stat-accessible').textContent = data.content_stats.accessible;
    document.getElementById('stat-watched').textContent = data.recent_access ? data.recent_access.length : 0;
  }
  
  // Update member since
  if (data.user && data.user.created_at) {
    const date = new Date(data.user.created_at);
    document.getElementById('stat-member-since').textContent = date.toLocaleDateString();
  }
  
  // Update recent activity
  updateRecentActivity(data.recent_access);
}

// Update recent activity list
function updateRecentActivity(activities) {
  const container = document.getElementById('activity-list');
  
  if (!activities || activities.length === 0) {
    container.innerHTML = '<div class="empty-state"><p>No recent activity</p></div>';
    return;
  }
  
  let html = '';
  activities.forEach(activity => {
    const date = new Date(activity.access_time);
    const timeAgo = getTimeAgo(date);
    
    html += `
      <div class="activity-item">
        <div class="activity-icon ${activity.access_status === 'granted' ? 'access' : 'denied'}">
          <i class="fas fa-${activity.access_status === 'granted' ? 'check' : 'times'}"></i>
        </div>
        <div class="activity-content">
          <div class="activity-title">${activity.title}</div>
          <div class="activity-time">${timeAgo}</div>
        </div>
      </div>
    `;
  });
  
  container.innerHTML = html;
}

// Get time ago string
function getTimeAgo(date) {
  const now = new Date();
  const diff = now - date;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} minute${minutes > 1 ? 's' : ''} ago`;
  if (hours < 24) return `${hours} hour${hours > 1 ? 's' : ''} ago`;
  if (days < 7) return `${days} day${days > 1 ? 's' : ''} ago`;
  return date.toLocaleDateString();
}

// Show alert message
function showAlert(message, type = 'error') {
  const container = document.getElementById('alert-container');
  if (!container) return;
  
  container.innerHTML = `
    <div class="alert alert-${type}">
      <i class="fas fa-${type === 'error' ? 'exclamation-circle' : 'check-circle'}"></i>
      ${message}
    </div>
  `;
  
  setTimeout(() => {
    container.innerHTML = '';
  }, 5000);
}

// Profile modal functions
function openProfileModal() {
  const user = getUser();
  if (!user) return;
  
  document.getElementById('profile-name').value = user.name;
  document.getElementById('profile-email').value = user.email;
  document.getElementById('profile-modal').classList.add('active');
}

function closeProfileModal() {
  document.getElementById('profile-modal').classList.remove('active');
}

async function saveProfile() {
  const name = document.getElementById('profile-name').value;
  const email = document.getElementById('profile-email').value;
  
  if (!name || !email) {
    showAlert('Please fill in all fields', 'error');
    return;
  }
  
  try {
    const data = await apiRequest('/api/profile', {
      method: 'PUT',
      body: JSON.stringify({ name, email })
    });
    
    if (data.success) {
      // Update local storage
      const user = getUser();
      user.name = name;
      user.email = email;
      localStorage.setItem('user', JSON.stringify(user));
      
      updateUserUI();
      closeProfileModal();
      showAlert('Profile updated successfully', 'success');
    }
  } catch (error) {
    showAlert(error.message, 'error');
  }
}

// Check subscription expiry
async function checkExpiry() {
  try {
    const data = await apiRequest('/api/subscription/expiry-check');
    
    if (data.success && data.data.notification) {
      const notification = data.data.notification;
      showAlert(notification.message, notification.type === 'expired' ? 'error' : 'warning');
    }
  } catch (error) {
    console.error('Error checking expiry:', error);
  }
}

// Initialize dashboard
document.addEventListener('DOMContentLoaded', function() {
  // Only run on dashboard page
  if (!window.location.pathname.includes('dashboard.html')) return;
  
  loadDashboard();
  checkExpiry();
  
  // Setup profile link
  const profileLink = document.getElementById('sidebar-profile') || document.getElementById('profile-link');
  if (profileLink) {
    profileLink.addEventListener('click', function(e) {
      e.preventDefault();
      openProfileModal();
    });
  }
});

