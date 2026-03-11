/**
 * Subscription JavaScript
 * Handles subscription plans and upgrades
 */

// Current plan data
let currentSubscription = null;
let plansData = [];
let selectedPlanId = null;

// Load all plans
async function loadPlans() {
  try {
    const data = await apiRequest('/api/plans');
    
    if (data.success) {
      plansData = data.data;
      renderPlans(data.data);
    }
  } catch (error) {
    console.error('Error loading plans:', error);
    showAlert('Failed to load plans', 'error');
  }
}

// Get current subscription
async function loadCurrentSubscription() {
  try {
    const data = await apiRequest('/api/subscription');
    
    if (data.success) {
      currentSubscription = data.data;
      updateCurrentPlanUI(data.data);
    }
  } catch (error) {
    console.error('Error loading subscription:', error);
  }
}

// Update current plan UI
function updateCurrentPlanUI(subscription) {
  const card = document.getElementById('current-plan-card');
  if (!subscription || subscription.plan_name === 'Free') {
    card.style.display = 'none';
    return;
  }
  
  card.style.display = 'block';
  document.getElementById('current-plan-name').textContent = subscription.plan_name;
  document.getElementById('current-plan-desc').textContent = 
    `$${subscription.price}/${subscription.billing_cycle || 'month'} - Renews on ${new Date(subscription.expiry_date).toLocaleDateString()}`;
}

// Render plans
function renderPlans(plans) {
  const grid = document.getElementById('pricing-grid');
  let currentTier = 'free';
  
  if (currentSubscription) {
    const tierMap = { 'Free': 'free', 'Basic': 'basic', 'Premium': 'premium' };
    currentTier = tierMap[currentSubscription.plan_name] || 'free';
  }
  
  let html = '';
  
  plans.forEach((plan, index) => {
    const isCurrentPlan = currentSubscription && currentSubscription.plan_id === plan.id;
    const isFeatured = plan.plan_name === 'Basic';
    const tierClass = plan.plan_name.toLowerCase();
    
    html += `
      <div class="pricing-card ${isFeatured ? 'featured' : ''}">
        <div class="pricing-header">
          <h3 class="pricing-name">${plan.plan_name}</h3>
          <div class="pricing-price">$${plan.price}<span>/month</span></div>
        </div>
        <div class="pricing-features">
          ${renderPlanFeatures(plan.features)}
        </div>
        ${isCurrentPlan 
          ? `<button class="btn btn-secondary pricing-button" disabled>Current Plan</button>`
          : `<button class="btn ${isFeatured ? 'btn-primary' : 'btn-outline'} pricing-button" 
              onclick="openSubscribeModal(${plan.id})">
              ${getPlanButtonText(currentTier, tierClass)}
            </button>`
        }
      </div>
    `;
  });
  
  grid.innerHTML = html;
}

// Render plan features
function renderPlanFeatures(features) {
  if (!features) return '';
  
  const featureList = features.split(',').map(f => f.trim());
  let html = '';
  
  const planFeatures = {
    'Free': ['Basic dashboard', 'Limited content'],
    'Basic': ['Full dashboard', 'Articles access', 'Videos access'],
    'Premium': ['Everything in Basic', 'Download resources', 'Full dashboard', 'Priority support']
  };
  
  const planName = Object.keys(planFeatures).find(key => 
    featureList.some(f => f.toLowerCase().includes(key.toLowerCase()))
  ) || 'Free';
  
  const featuresToShow = planFeatures[planName] || planFeatures['Free'];
  
  featuresToShow.forEach(feature => {
    html += `<div class="pricing-feature"><i class="fas fa-check"></i>${feature}</div>`;
  });
  
  return html;
}

// Get appropriate button text based on current tier
function getPlanButtonText(currentTier, planTier) {
  const tierOrder = ['free', 'basic', 'premium'];
  const currentIndex = tierOrder.indexOf(currentTier);
  const planIndex = tierOrder.indexOf(planTier);
  
  if (planIndex > currentIndex) {
    return 'Upgrade';
  } else if (planIndex < currentIndex) {
    return 'Downgrade';
  }
  return 'Select';
}

// Open subscribe modal
function openSubscribeModal(planId) {
  selectedPlanId = planId;
  const plan = plansData.find(p => p.id === planId);
  
  if (!plan) return;
  
  document.getElementById('subscribe-plan-name').textContent = plan.plan_name;
  document.getElementById('subscribe-price').innerHTML = `$${plan.price}<span>/month</span>`;
  
  // Update message based on current plan
  if (currentSubscription) {
    const currentTier = currentSubscription.plan_name.toLowerCase();
    const newTier = plan.plan_name.toLowerCase();
    
    if (newTier > currentTier) {
      document.getElementById('subscribe-message').textContent = 'You will be upgraded immediately. Additional charges may apply.';
    } else if (newTier < currentTier) {
      document.getElementById('subscribe-message').textContent = 'You will be downgraded at the end of your billing period.';
    } else {
      document.getElementById('subscribe-message').textContent = 'This is your current plan.';
    }
  } else {
    document.getElementById('subscribe-message').textContent = 'Click subscribe to start your subscription.';
  }
  
  // Render features
  const featuresHtml = renderPlanFeatures(plan.features);
  document.getElementById('subscribe-features').innerHTML = featuresHtml;
  
  document.getElementById('subscribe-modal').classList.add('active');
}

// Close subscribe modal
function closeSubscribeModal() {
  document.getElementById('subscribe-modal').classList.remove('active');
  selectedPlanId = null;
}

// Confirm subscription
async function confirmSubscription() {
  if (!selectedPlanId) return;
  
  const btn = document.getElementById('confirm-subscribe-btn');
  btn.disabled = true;
  btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Processing...';
  
  try {
    const data = await apiRequest('/api/subscribe', {
      method: 'POST',
      body: JSON.stringify({ planId: selectedPlanId })
    });
    
    if (data.success) {
      showAlert('Subscription updated successfully!', 'success');
      closeSubscribeModal();
      
      // Reload current subscription
      await loadCurrentSubscription();
      await loadPlans();
    }
  } catch (error) {
    showAlert(error.message, 'error');
  } finally {
    btn.disabled = false;
    btn.innerHTML = '<i class="fas fa-check"></i> Subscribe Now';
  }
}

// Show alert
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

// Initialize
document.addEventListener('DOMContentLoaded', function() {
  if (!window.location.pathname.includes('plans.html')) return;
  
  loadPlans();
  loadCurrentSubscription();
});

