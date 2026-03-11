/**
 * Content JavaScript
 * Handles content library and access
 */

let allContent = [];
let currentFilter = 'all';
let userTier = 'free';

// Load all content
async function loadContent() {
  try {
    const data = await apiRequest('/api/content');
    
    if (data.success) {
      allContent = data.data.all_content;
      userTier = data.data.user_tier;
      
      updateTierInfo(userTier);
      renderContent(allContent);
    }
  } catch (error) {
    console.error('Error loading content:', error);
    showAlert('Failed to load content', 'error');
  }
}

// Update tier info banner
function updateTierInfo(tier) {
  document.getElementById('user-tier').textContent = tier.charAt(0).toUpperCase() + tier.slice(1);
  
  const accessInfo = document.getElementById('tier-access-info');
  if (tier === 'free') {
    accessInfo.textContent = 'You have access to free content only';
  } else if (tier === 'basic') {
    accessInfo.textContent = 'You have access to Basic content (articles & videos)';
  } else {
    accessInfo.textContent = 'You have full access to all content';
  }
}

// Render content grid
function renderContent(content) {
  const grid = document.getElementById('content-grid');
  
  const filtered = currentFilter === 'all' 
    ? content 
    : content.filter(c => c.content_type === currentFilter);
  
  if (filtered.length === 0) {
    grid.innerHTML = '<div class="empty-state" style="grid-column: 1/-1;"><div class="empty-state-icon"><i class="fas fa-folder-open"></i></div><h3>No content found</h3><p>Check back later for new content</p></div>';
    return;
  }
  
  let html = '';
  filtered.forEach(item => {
    const icon = getContentIcon(item.content_type);
    const badgeClass = item.tier_required;
    const isLocked = !item.accessible;
    
    html += '<div class="content-card ' + (isLocked ? 'content-locked' : '') + '" onclick="viewContent(' + item.id + ')"><div class="content-thumbnail"><i class="fas fa-' + icon + '"></i><span class="content-badge ' + badgeClass + '">' + item.tier_required + '</span></div><div class="content-body"><h4 class="content-title">' + item.title + '</h4><p class="content-description">' + (item.description || 'No description available') + '</p><div class="content-meta"><span class="content-type"><i class="fas fa-' + icon + '"></i> ' + item.content_type + '</span>' + (isLocked ? '<span><i class="fas fa-lock"></i> Locked</span>' : '') + '</div></div>';
  });
  
  grid.innerHTML = html;
}

// Get content type icon
function getContentIcon(type) {
  const icons = { 'article': 'file-alt', 'video': 'play-circle', 'download': 'download' };
  return icons[type] || 'file';
}

// View content details
async function viewContent(id) {
  try {
    const data = await apiRequest('/api/content/' + id);
    
    if (data.success) {
      const item = data.data;
      document.getElementById('content-title').textContent = item.title;
      
      const icon = getContentIcon(item.content_type);
      document.getElementById('content-body').innerHTML = '<div style="margin-bottom: 20px;"><span class="content-badge ' + item.tier_required + '">' + item.tier_required + '</span><span style="margin-left: 10px; color: var(--text-muted);"><i class="fas fa-' + icon + '"></i> ' + item.content_type + '</span></div><p>' + (item.description || 'No description available') + '</p><div class="content-viewer-actions"><button class="btn btn-primary"><i class="fas fa-' + (item.content_type === 'download' ? 'download' : 'play') + '"></i> ' + (item.content_type === 'download' ? 'Download' : 'Access Content') + '</button></div>';
      
      document.getElementById('content-modal').classList.add('active');
    } else {
      document.getElementById('access-denied-message').textContent = data.message;
      document.getElementById('access-denied-modal').classList.add('active');
    }
  } catch (error) {
    console.error('Error viewing content:', error);
    showAlert('Failed to load content', 'error');
  }
}

function closeContentModal() {
  document.getElementById('content-modal').classList.remove('active');
}

function closeAccessDeniedModal() {
  document.getElementById('access-denied-modal').classList.remove('active');
}

function filterContent(type) {
  currentFilter = type;
  document.querySelectorAll('.filter-pill').forEach(pill => {
    pill.classList.remove('active');
    if (pill.dataset.filter === type) { pill.classList.add('active'); }
  });
  renderContent(allContent);
}

async function searchContent(query) {
  if (!query) { renderContent(allContent); return; }
  try {
    const data = await apiRequest('/api/content/search?q=' + encodeURIComponent(query));
    if (data.success) { renderContent(data.data.results); }
  } catch (error) { console.error('Search error:', error); }
}

function showAlert(message, type) {
  const container = document.getElementById('alert-container');
  if (!container) return;
  container.innerHTML = '<div class="alert alert-' + type + '"><i class="fas fa-' + (type === 'error' ? 'exclamation-circle' : 'check-circle') + '"></i> ' + message + '</div>';
  setTimeout(() => { container.innerHTML = ''; }, 5000);
}

document.addEventListener('DOMContentLoaded', function() {
  if (!window.location.pathname.includes('content.html')) return;
  loadContent();
  
  document.querySelectorAll('.filter-pill').forEach(pill => {
    pill.addEventListener('click', function() { filterContent(this.dataset.filter); });
  });
  
  const searchInput = document.getElementById('search-input');
  if (searchInput) {
    let searchTimeout;
    searchInput.addEventListener('input', function() {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => { searchContent(this.value); }, 300);
    });
  }
  
  const urlParams = new URLSearchParams(window.location.search);
  const typeParam = urlParams.get('type');
  if (typeParam) { filterContent(typeParam); }
});
