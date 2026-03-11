/**
 * Admin JavaScript
 * Handles admin dashboard functionality
 */

// Current selected user for plan update
let selectedUserId = null;

// Load dashboard stats
async function loadDashboard() {
  try {
    const data = await apiRequest('/api/admin/dashboard');
    
    if (data.success) {
      renderDashboardStats(data.data);
    }
  } catch (error) {
    console.error('Error loading dashboard:', error);
  }
}

// Render dashboard statistics
function renderDashboardStats(stats) {
  // Stats cards
  document.getElementById('admin-stats').innerHTML = '<div class="admin-stat-card"><div class="admin-stat-icon users"><i class="fas fa-users"></i></div><div class="admin-stat-info"><h3>' + stats.total_users + '</h3><p>Total Users</p></div><div class="admin-stat-card"><div class="admin-stat-icon subscriptions"><i class="fas fa-credit-card"></i></div><div class="admin-stat-info"><h3>' + stats.active_subscriptions + '</h3><p>Active Subscriptions</p></div><div class="admin-stat-card"><div class="admin-stat-icon revenue"><i class="fas fa-dollar-sign"></i></div><div class="admin-stat-info"><h3>$' + (stats.total_revenue || 0).toFixed(2) + '</h3><p>Total Revenue</p></div><div class="admin-stat-card"><div class="admin-stat-icon content"><i class="fas fa-folder"></i></div><div class="admin-stat-info"><h3>' + stats.content_stats.total + '</h3><p>Total Content</p></div>';
  
  // Revenue chart
  let revenueHtml = '';
  stats.revenue_by_plan.forEach(item => {
    revenueHtml += '<div class="revenue-item"><div class="revenue-plan"><span class="revenue-plan-color" style="background: var(--primary-color);"></span><span class="revenue-plan-name">' + item.plan_name + '</span></div><span class="revenue-amount">$' + (item.revenue || 0).toFixed(2) + '</span></div>';
  });
  document.getElementById('revenue-chart').innerHTML = revenueHtml;
  
  // Distribution chart
  let distHtml = '';
  stats.subscription_distribution.forEach(item => {
    const iconClass = item.plan_name.toLowerCase();
    distHtml += '<div class="distribution-item"><div class="distribution-icon ' + iconClass + '"><i class="fas fa-' + (iconClass === 'premium' ? 'crown' : 'user') + '"></i></div><div class="distribution-info"><div class="distribution-name">' + item.plan_name + '</div><div class="distribution-count">' + item.count + ' subscribers</div></div>';
  });
  document.getElementById('distribution-chart').innerHTML = distHtml;
  
  // Recent signups
  let signupsHtml = '';
  stats.recent_signups.forEach(user => {
    const date = new Date(user.created_at).toLocaleDateString();
    signupsHtml += '<tr><td>' + user.name + '</td><td>' + user.email + '</td><td>' + date + '</td></tr>';
  });
  document.getElementById('recent-signups').innerHTML = signupsHtml;
}

// Load users
async function loadUsers() {
  try {
    const data = await apiRequest('/api/admin/users?limit=100');
    
    if (data.success) {
      renderUsersTable(data.data.users);
    }
  } catch (error) {
    console.error('Error loading users:', error);
  }
}

// Render users table
function renderUsersTable(users) {
  let html = '';
  users.forEach(user => {
    const date = new Date(user.created_at).toLocaleDateString();
    const statusClass = user.status === 'active' ? 'success' : user.status === 'suspended' ? 'danger' : 'warning';
    html += '<tr><td>' + user.id + '</td><td>' + user.name + '</td><td>' + user.email + '</td><td><span class="badge badge-' + (user.plan_name ? 'info' : 'warning') + '">' + (user.plan_name || 'Free') + '</span></td><td><span class="badge badge-' + statusClass + '">' + user.status + '</span></td><td>' + date + '</td><td><div class="user-table-actions"><button onclick="openUpdatePlanModal(' + user.id + ', \'' + user.name + '\')"><i class="fas fa-edit"></i></button><button class="danger" onclick="deleteUser(' + user.id + ')"><i class="fas fa-trash"></i></button></div></td></tr>';
  });
  document.getElementById('users-table').innerHTML = html;
}

// Load subscriptions
async function loadSubscriptions() {
  try {
    const data = await apiRequest('/api/admin/subscriptions?limit=100');
    
    if (data.success) {
      renderSubscriptionsTable(data.data.subscriptions);
    }
  } catch (error) {
    console.error('Error loading subscriptions:', error);
  }
}

function renderSubscriptionsTable(subscriptions) {
  let html = '';
  subscriptions.forEach(sub => {
    const startDate = new Date(sub.start_date).toLocaleDateString();
    const expiryDate = new Date(sub.expiry_date).toLocaleDateString();
    const statusClass = sub.status === 'active' ? 'success' : sub.status === 'expired' ? 'danger' : 'warning';
    html += '<tr><td>' + sub.id + '</td><td>' + sub.name + '</td><td><span class="badge badge-info">' + sub.plan_name + '</span></td><td>' + startDate + '</td><td>' + expiryDate + '</td><td><span class="badge badge-' + statusClass + '">' + sub.status + '</span></td></tr>';
  });
  document.getElementById('subscriptions-table').innerHTML = html;
}

// Load content
async function loadAdminContent() {
  try {
    const data = await apiRequest('/api/admin/content');
    
    if (data.success) {
      renderContentTable(data.data);
    }
  } catch (error) {
    console.error('Error loading content:', error);
  }
}

function renderContentTable(content) {
  let html = '';
  content.forEach(item => {
    const date = new Date(item.created_at).toLocaleDateString();
    html += '<tr><td>' + item.id + '</td><td>' + item.title + '</td><td><span class="badge badge-info">' + item.content_type + '</span></td><td><span class="badge badge-' + (item.tier_required === 'free' ? 'success' : item.tier_required === 'basic' ? 'info' : 'danger') + '">' + item.tier_required + '</span></td><td>' + date + '</td><td><div class="content-actions"><button onclick="editContent(' + item.id + ')"><i class="fas fa-edit"></i></button><button class="delete" onclick="deleteContent(' + item.id + ')"><i class="fas fa-trash"></i></button></div></td></tr>';
  });
  document.getElementById('content-table').innerHTML = html;
}

// Page navigation
document.querySelectorAll('.sidebar-link[data-page]').forEach(link => {
  link.addEventListener('click', function(e) {
    e.preventDefault();
    const page = this.dataset.page;
    
    // Update active state
    document.querySelectorAll('.sidebar-link').forEach(l => l.classList.remove('active'));
    this.classList.add('active');
    
    // Show/hide pages
    document.querySelectorAll('[id^="page-"]').forEach(p => p.style.display = 'none');
    document.getElementById('page-' + page).style.display = 'block';
    
    // Load data for page
    if (page === 'dashboard') loadDashboard();
    if (page === 'users') loadUsers();
    if (page === 'subscriptions') loadSubscriptions();
    if (page === 'content') loadAdminContent();
    if (page === 'analytics') loadAnalytics();
  });
});

// Update plan modal
function openUpdatePlanModal(userId, userName) {
  selectedUserId = userId;
  document.getElementById('update-plan-user-name').textContent = userName;
  
  // Load plans
  apiRequest('/api/plans').then(data => {
    if (data.success) {
      let options = '';
      data.data.forEach(plan => {
        options += '<option value="' + plan.id + '">' + plan.plan_name + ' - $' + plan.price + '</option>';
      });
      document.getElementById('update-plan-select').innerHTML = options;
    }
  });
  
  document.getElementById('update-plan-modal').classList.add('active');
}

function closeUpdatePlanModal() {
  document.getElementById('update-plan-modal').classList.remove('active');
  selectedUserId = null;
}

async function confirmUpdatePlan() {
  if (!selectedUserId) return;
  
  const planId = document.getElementById('update-plan-select').value;
  
  try {
    const data = await apiRequest('/api/admin/users/' + selectedUserId + '/plan', {
      method: 'PUT',
      body: JSON.stringify({ planId: parseInt(planId) })
    });
    
    if (data.success) {
      alert('Plan updated successfully!');
      closeUpdatePlanModal();
      loadUsers();
    }
  } catch (error) {
    alert('Error updating plan: ' + error.message);
  }
}

// Delete user
async function deleteUser(userId) {
  if (!confirm('Are you sure you want to delete this user?')) return;
  
  try {
    const data = await apiRequest('/api/admin/users/' + userId, { method: 'DELETE' });
    
    if (data.success) {
      alert('User deleted successfully!');
      loadUsers();
    }
  } catch (error) {
    alert('Error deleting user: ' + error.message);
  }
}

// Add content modal
function openAddContentModal() {
  document.getElementById('add-content-modal').classList.add('active');
}

function closeAddContentModal() {
  document.getElementById('add-content-modal').classList.remove('active');
}

async function addContent() {
  const title = document.getElementById('content-title-input').value;
  const description = document.getElementById('content-description-input').value;
  const content_type = document.getElementById('content-type-input').value;
  const tier_required = document.getElementById('content-tier-input').value;
  const content_url = document.getElementById('content-url-input').value;
  
  if (!title || !content_type) {
    alert('Please fill in required fields');
    return;
  }
  
  try {
    const data = await apiRequest('/api/admin/content', {
      method: 'POST',
      body: JSON.stringify({ title, description, content_type, tier_required, content_url })
    });
    
    if (data.success) {
      alert('Content added successfully!');
      closeAddContentModal();
      loadAdminContent();
    }
  } catch (error) {
    alert('Error adding content: ' + error.message);
  }
}

// Delete content
async function deleteContent(contentId) {
  if (!confirm('Are you sure you want to delete this content?')) return;
  
  try {
    const data = await apiRequest('/api/admin/content/' + contentId, { method: 'DELETE' });
    
    if (data.success) {
      alert('Content deleted successfully!');
      loadAdminContent();
    }
  } catch (error) {
    alert('Error deleting content: ' + error.message);
  }
}

// Load analytics
async function loadAnalytics() {
  try {
    const data = await apiRequest('/api/admin/analytics?period=30');
    
    if (data.success) {
      // Render top content
      let topHtml = '';
      data.data.top_content.forEach((item, index) => {
        const rankClass = index === 0 ? 'gold' : index === 1 ? 'silver' : index === 2 ? 'bronze' : '';
        topHtml += '<div class="top-content-item"><div class="top-content-rank ' + rankClass + '">' + (index + 1) + '</div><div class="top-content-info"><div class="top-content-title">' + item.title + '</div><div class="top-content-type">' + item.content_type + '</div><div class="top-content-views">' + item.access_count + '</div>';
      });
      document.getElementById('top-content').innerHTML = topHtml;
    }
  } catch (error) {
    console.error('Error loading analytics:', error);
  }
}

// Initialize
document.addEventListener('DOMContentLoaded', function() {
  if (!window.location.pathname.includes('admin.html')) return;
  loadDashboard();
});
