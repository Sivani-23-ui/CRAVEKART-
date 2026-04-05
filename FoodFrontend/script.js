// Configuration
const API_BASE_URL = "http://localhost:5000/api";
const SOCKET_URL = "http://localhost:5000";

// State Management
let currentUser = null;
let cart = [];
let restaurants = [];
let favoriteRestaurants = [];
let favoriteMenuItems = [];
const socket = io(SOCKET_URL);

// ==================== Initialization ====================
document.addEventListener('DOMContentLoaded', () => {
  loadRestaurants();
  setupEventListeners();
  loadUserFromStorage();
  loadCartFromStorage();
  loadFavoritesFromStorage();
  loadFavoriteMenuItemsFromStorage();
  setupSocketListeners();
});

// ==================== Event Listeners ====================
function setupEventListeners() {
  // Auth buttons
  document.getElementById('loginBtn').addEventListener('click', () => window.location.href = 'login.html');
  document.getElementById('signupBtn').addEventListener('click', () => window.location.href = 'register.html');
  const adminBtn = document.getElementById('adminBtn');
  if (adminBtn) adminBtn.addEventListener('click', () => window.location.href = 'admin.html');
  const restBtn = document.getElementById('restBtn');
  if (restBtn) restBtn.addEventListener('click', () => window.location.href = 'restaurant.html');
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) logoutBtn.addEventListener('click', () => logout());
  
  // Forms
  const loginForm = document.getElementById('loginForm');
  if (loginForm) loginForm.addEventListener('submit', handleLogin);
  const signupForm = document.getElementById('signupForm');
  if (signupForm) signupForm.addEventListener('submit', handleSignup);
  
  // Navigation
  document.getElementById('cartBtn').addEventListener('click', viewCart);
  document.getElementById('favBtn').addEventListener('click', viewFavorites);
  document.getElementById('ordersBtn').addEventListener('click', viewOrders);
  document.getElementById('profileBtn').addEventListener('click', viewProfile);
  
  // Search
  document.getElementById('searchInput').addEventListener('input', handleSearch);
  
  // Filters
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', handleFilter);
  });
}

// ==================== API Calls ====================
async function loadRestaurants() {
  try {
    const response = await fetch(`${API_BASE_URL}/restaurants/all`);
    restaurants = await response.json();
    displayRestaurants(restaurants);
  } catch (error) {
    console.error('Error loading restaurants:', error);
    showNotification('Failed to load restaurants. Using demo data.', 'error');
    loadDemoRestaurants();
  }
}

function loadDemoRestaurants() {
  restaurants = [
    {
      _id: '1',
      name: 'Pizza Planet',
      description: 'Stone-baked pizzas, creamy pasta, and garlic bread combos',
      image: 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&fit=crop&w=900&q=80',
      rating: 4.7,
      deliveryTime: 24,
      deliveryFee: 20,
      cuisines: ['Pizza', 'Italian', 'Pasta'],
      isOpen: true
    },
    {
      _id: '2',
      name: 'Burger Barn',
      description: 'Loaded burgers, peri peri fries, and thick shakes',
      image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?auto=format&fit=crop&w=900&q=80',
      rating: 4.4,
      deliveryTime: 18,
      deliveryFee: 25,
      cuisines: ['Burger', 'American', 'Fast Food'],
      isOpen: true
    },
    {
      _id: '3',
      name: 'Spice Villa',
      description: 'Royal biryanis, buttery curries, and kebab platters',
      image: 'https://images.unsplash.com/photo-1585937421612-70a008356fbe?auto=format&fit=crop&w=900&q=80',
      rating: 4.8,
      deliveryTime: 29,
      deliveryFee: 40,
      cuisines: ['Indian', 'Biryani', 'North Indian'],
      isOpen: true
    },
    {
      _id: '4',
      name: 'Dragon Wok',
      description: 'Wok-tossed noodles, fried rice, and dim sum favorites',
      image: 'https://images.unsplash.com/photo-1563245372-f21724e3856d?auto=format&fit=crop&w=900&q=80',
      rating: 4.5,
      deliveryTime: 22,
      deliveryFee: 35,
      cuisines: ['Chinese', 'Asian', 'Noodles'],
      isOpen: true
    },
    {
      _id: '5',
      name: 'Sugar Rush Bakery',
      description: 'Cakes, donuts, cheesecakes, and iced coffee treats',
      image: 'https://images.unsplash.com/photo-1551024601-bec78aea704b?auto=format&fit=crop&w=900&q=80',
      rating: 4.9,
      deliveryTime: 16,
      deliveryFee: 15,
      cuisines: ['Desserts', 'Bakery', 'Beverages'],
      isOpen: true
    }
  ];
  displayRestaurants(restaurants);
}

async function handleLogin(e) {
  e.preventDefault();
  
  const email = document.getElementById('loginEmail').value;
  const password = document.getElementById('loginPassword').value;
  // try to get type from modal if present, fallback to hidden or default
  const userTypeField = document.getElementById('loginUserType');
  const userType = userTypeField ? userTypeField.value : 'user';
  const role = userType.toString().toUpperCase();
  
  try {
    const response = await fetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, role })
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      showNotification(data.message, 'error');
      return;
    }
    
    currentUser = data.user;
    // save token if returned
    if (data.token) {
      localStorage.setItem('token', data.token);
    }

    // normalize role -> userType for UI
    if (currentUser && currentUser.role) {
      const r = currentUser.role.toString().toUpperCase();
      if (r === 'ADMIN') currentUser.userType = 'admin';
      else if (r === 'RESTAURANT') currentUser.userType = 'restaurant';
      else currentUser.userType = 'user';
    }

    saveUserToStorage();
    closeModal('loginModal');
    updateAuthUI();
    socket.emit('join_user', currentUser.id || currentUser._id);
    showNotification('Login successful!', 'success');

    // redirect based on role
    if (currentUser.userType === 'admin') {
      window.location.href = 'admin-dashboard.html';
    } else if (currentUser.userType === 'restaurant') {
      window.location.href = 'restaurant-dashboard.html';
    } else {
      window.location.href = 'index.html';
    }
  } catch (error) {
    console.error('Login error:', error);
    showNotification('Login failed', 'error');
  }
}

async function handleSignup(e) {
  e.preventDefault();
  
  const name = document.getElementById('signupName').value;
  const email = document.getElementById('signupEmail').value;
  const phone = document.getElementById('signupPhone').value;
  const password = document.getElementById('signupPassword').value;
  const userType = document.getElementById('signupUserType')?.value || 'user';
  
  try {
    const response = await fetch(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        name, 
        email, 
        phone, 
        password, 
        role: (userType || 'user').toString().toUpperCase(),
        ownerName: document.getElementById('signupOwnerName')?.value || undefined,
        restaurantName: document.getElementById('signupRestaurantName')?.value || undefined
      })
    });
    
    const data = await response.json();
    
    if (!response.ok) {
      showNotification(data.message, 'error');
      return;
    }
    
    currentUser = data.user;
    if (data.token) localStorage.setItem('token', data.token);
    // normalize role
    if (currentUser && currentUser.role) {
      const r = currentUser.role.toString().toUpperCase();
      if (r === 'ADMIN') currentUser.userType = 'admin';
      else if (r === 'RESTAURANT') currentUser.userType = 'restaurant';
      else currentUser.userType = 'user';
    }
    saveUserToStorage();
    closeModal('signupModal');
    updateAuthUI();
    socket.emit('join_user', currentUser.id || currentUser._id);
    showNotification('Sign up successful! Welcome to CraveKart', 'success');
    // Redirect based on role after signup
    if (currentUser.userType === 'admin') {
      window.location.href = 'admin-dashboard.html';
    } else if (currentUser.userType === 'restaurant') {
      window.location.href = 'restaurant-dashboard.html';
    } else {
      window.location.href = 'index.html';
    }
  } catch (error) {
    console.error('Signup error:', error);
    showNotification('Sign up failed', 'error');
  }
}

// ==================== Display Functions ====================
function displayRestaurants(restaurantList) {
  const grid = document.getElementById('restaurantsGrid');
  
  if (restaurantList.length === 0) {
    grid.innerHTML = '<p style="grid-column: 1/-1; text-align: center; color: #666;">No restaurants found</p>';
    return;
  }
  
  grid.innerHTML = restaurantList.map(restaurant => `
    <div class="restaurant-card" onclick="openRestaurant('${restaurant._id}', '${restaurant.name}')">
      <div style="position: relative;">
        <img src="${restaurant.image}" alt="${restaurant.name}" class="restaurant-image">
        <button class="restaurant-favorite-btn ${isFavoriteRestaurant(restaurant._id) ? 'active' : ''}"
          onclick="toggleFavoriteRestaurant(event, '${restaurant._id}')"
          title="Save to favorites">
          ${isFavoriteRestaurant(restaurant._id) ? '♥' : '♡'}
        </button>
        <div class="restaurant-image-overlay">
          <span>⭐</span>
          <span>${restaurant.rating}</span>
        </div>
      </div>
      <div class="restaurant-info">
        <div class="restaurant-name">${restaurant.name}</div>
        <div class="restaurant-cuisines">${restaurant.cuisines?.join(', ') || 'Multiple cuisines'}</div>
        <div class="restaurant-meta">
          <span>🚚 ${restaurant.deliveryTime} min</span>
          <span>₹${restaurant.deliveryFee} delivery</span>
        </div>
      </div>
    </div>
  `).join('');
}

function viewCart() {
  if (!currentUser) {
    window.location.href = 'login.html';
    return;
  }
  
  let cartHTML = '<h3>Shopping Cart</h3>';
  
  if (cart.length === 0) {
    cartHTML += '<p>Your cart is empty</p>';
  } else {
    let total = 0;
    cartHTML += '<table style="width: 100%; margin-bottom: 20px;">';
    cartHTML += '<tr><th>Item</th><th>Qty</th><th>Price</th><th>Total</th></tr>';
    
    cart.forEach((item, index) => {
      const itemTotal = item.price * item.quantity;
      total += itemTotal;
      cartHTML += `
        <tr>
          <td>${item.name}</td>
          <td>
            <button class="btn-primary" style="width:auto; padding: 4px 10px; min-width: 32px;" onclick="updateCartQuantity(${index}, -1)">-</button>
            ${item.quantity}
            <button class="btn-primary" style="width:auto; padding: 4px 10px; min-width: 32px;" onclick="updateCartQuantity(${index}, 1)">+</button>
          </td>
          <td>₹${item.price}</td>
          <td>₹${itemTotal}</td>
          <td><button class="btn-primary" style="width:auto; padding: 8px 14px;" onclick="removeFromCart(${index})">Remove</button></td>
        </tr>
      `;
    });
    
    cartHTML += '</table>';
    cartHTML += `<h4>Total: ₹${total}</h4>`;
    cartHTML += '<button class="btn-primary" onclick="checkout()">Proceed to Checkout</button>';
  }
  
  const modal = document.createElement('div');
  modal.className = 'modal show';
  modal.innerHTML = `
    <div class="modal-content" style="width: 90%; max-width: 600px; max-height: 80vh; overflow-y: auto;">
      <div class="modal-header">
        <span>Cart</span>
        <button class="close-btn" onclick="this.parentElement.parentElement.parentElement.remove()">&times;</button>
      </div>
      ${cartHTML}
    </div>
  `;
  document.body.appendChild(modal);
}

function updateCartQuantity(index, change) {
  cart[index].quantity += change;
  if (cart[index].quantity <= 0) {
    removeFromCart(index);
    return;
  }
  saveCartToStorage();
  updateCartBadge();
  document.querySelectorAll('.modal').forEach(modal => modal.remove());
  viewCart();
}

function removeFromCart(index) {
  cart.splice(index, 1);
  saveCartToStorage();
  updateCartBadge();
}

function updateCartBadge() {
  const badge = document.getElementById('cartBadge');
  const total = cart.reduce((sum, item) => sum + item.quantity, 0);
  if (total > 0) {
    badge.textContent = total;
    badge.style.display = 'flex';
  } else {
    badge.style.display = 'none';
  }
}

function viewFavorites() {
  if (!currentUser) {
    window.location.href = 'login.html';
    return;
  }
  
  if (favoriteRestaurants.length === 0 && favoriteMenuItems.length === 0) {
    showNotification('No favorites added yet', 'info');
    return;
  }

  const favoriteRestaurantsHtml = favoriteRestaurants.length > 0
    ? `
      <div style="margin-bottom: 24px;">
        <h3 style="margin-bottom: 12px;">Favorite Restaurants</h3>
        ${favoriteRestaurants.map(restaurant => `
          <div style="display: flex; justify-content: space-between; gap: 12px; padding: 12px 0; border-bottom: 1px solid #f2e2d8; align-items: center;">
            <div>
              <div style="font-weight: 700;">${restaurant.name}</div>
              <div style="font-size: 13px; color: #7a6358;">${restaurant.cuisines?.join(', ') || 'Multiple cuisines'}</div>
            </div>
            <button class="btn-primary" style="width: auto; padding: 10px 16px;" onclick="openFavoriteRestaurant('${restaurant._id}', '${restaurant.name}')">Open</button>
          </div>
        `).join('')}
      </div>
    `
    : '';

  const favoriteItemsHtml = favoriteMenuItems.length > 0
    ? `
      <div>
        <h3 style="margin-bottom: 12px;">Favorite Items</h3>
        ${favoriteMenuItems.map(item => `
          <div style="display: flex; justify-content: space-between; gap: 12px; padding: 12px 0; border-bottom: 1px solid #f2e2d8; align-items: center;">
            <div>
              <div style="font-weight: 700;">${item.name}</div>
              <div style="font-size: 13px; color: #7a6358;">${item.restaurantName || 'CraveKart'} • ₹${item.price}</div>
            </div>
            <button class="btn-primary" style="width: auto; padding: 10px 16px;" onclick="openFavoriteItemRestaurant('${item.restaurantId}', '${item.restaurantName || ''}')">View</button>
          </div>
        `).join('')}
      </div>
    `
    : '';

  const modal = document.createElement('div');
  modal.className = 'modal show';
  modal.innerHTML = `
    <div class="modal-content" style="width: 90%; max-width: 640px; max-height: 80vh; overflow-y: auto;">
      <div class="modal-header">
        <span>Your Favorites</span>
        <button class="close-btn" onclick="this.parentElement.parentElement.parentElement.remove()">&times;</button>
      </div>
      ${favoriteRestaurantsHtml}
      ${favoriteItemsHtml}
    </div>
  `;
  document.body.appendChild(modal);
}

async function viewOrders() {
  if (!currentUser) {
    window.location.href = 'login.html';
    return;
  }

  const userId = currentUser._id || currentUser.id;
  if (!userId) {
    showNotification('Unable to find your account details', 'error');
    return;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/orders/user/${userId}`);
    const orders = await response.json();

    if (!response.ok) {
      throw new Error(orders.message || 'Failed to load orders');
    }

    const content = orders.length === 0
      ? '<p style="color: #7a6358;">You have not placed any orders yet.</p>'
      : orders.map(order => {
          const restaurantName = order.restaurant?.name || 'Restaurant';
          const amount = order.finalAmount || order.totalAmount || 0;
          const itemCount = Array.isArray(order.items)
            ? order.items.reduce((sum, item) => sum + (item.quantity || 0), 0)
            : 0;
          const placedOn = order.createdAt
            ? new Date(order.createdAt).toLocaleString()
            : 'Recently placed';

          return `
            <div style="padding: 14px 0; border-bottom: 1px solid #f2e2d8;">
              <div style="display: flex; justify-content: space-between; gap: 16px; align-items: flex-start; margin-bottom: 8px;">
                <div>
                  <div style="font-weight: 700;">${restaurantName}</div>
                  <div style="font-size: 13px; color: #7a6358;">Order ID: ${order.orderId}</div>
                  <div style="font-size: 13px; color: #7a6358;">Placed: ${placedOn}</div>
                </div>
                <div style="text-align: right;">
                  <div style="font-weight: 700; text-transform: capitalize;">${formatOrderStatus(order.status)}</div>
                  <div style="font-size: 13px; color: #7a6358;">Rs.${amount}</div>
                </div>
              </div>
              <div style="display: flex; justify-content: space-between; gap: 16px; align-items: center;">
                <div style="font-size: 13px; color: #7a6358;">${itemCount} item${itemCount === 1 ? '' : 's'}</div>
                <button class="btn-primary" style="width: auto; padding: 10px 16px;" onclick="window.location.href='track.html?orderId=${order.orderId}'">Track</button>
              </div>
            </div>
          `;
        }).join('');

    const modal = document.createElement('div');
    modal.className = 'modal show';
    modal.innerHTML = `
      <div class="modal-content" style="width: 90%; max-width: 720px; max-height: 80vh; overflow-y: auto;">
        <div class="modal-header">
          <span>My Orders</span>
          <button class="close-btn" onclick="this.parentElement.parentElement.parentElement.remove()">&times;</button>
        </div>
        ${content}
      </div>
    `;
    document.body.appendChild(modal);
  } catch (error) {
    console.error('Orders error:', error);
    showNotification(error.message || 'Unable to load your orders', 'error');
  }
}

function viewProfile() {
  if (!currentUser) {
    window.location.href = 'login.html';
    return;
  }
  
  const modal = document.createElement('div');
  modal.className = 'modal show';
  modal.innerHTML = `
    <div class="modal-content">
      <div class="modal-header">
        <span>Profile</span>
        <button class="close-btn" onclick="this.parentElement.parentElement.parentElement.remove()">&times;</button>
      </div>
      <div style="text-align: center; padding: 20px;">
        <p><strong>Name:</strong> ${currentUser.name}</p>
        <p><strong>Email:</strong> ${currentUser.email}</p>
        <button class="btn-primary" onclick="logout()">Logout</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
}

function openRestaurant(restaurantId, restaurantName) {
  // Navigate to restaurant detail page
  localStorage.setItem('selectedRestaurant', JSON.stringify({
    id: restaurantId,
    name: restaurantName
  }));
  window.location.href = 'restaurant.html';
}

function openFavoriteRestaurant(restaurantId, restaurantName) {
  localStorage.setItem('selectedRestaurant', JSON.stringify({
    id: restaurantId,
    name: restaurantName
  }));
  window.location.href = 'restaurant.html';
}

function openFavoriteItemRestaurant(restaurantId, restaurantName) {
  localStorage.setItem('selectedRestaurant', JSON.stringify({
    id: restaurantId,
    name: restaurantName
  }));
  window.location.href = 'restaurant.html';
}

// ==================== Search & Filter ====================
function handleSearch(e) {
  const query = e.target.value.toLowerCase();
  
  if (query === '') {
    displayRestaurants(restaurants);
    return;
  }
  
  const filtered = restaurants.filter(r =>
    r.name.toLowerCase().includes(query) ||
    r.cuisines?.some(c => c.toLowerCase().includes(query))
  );
  
  displayRestaurants(filtered);
}

function handleFilter(e) {
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.classList.remove('active');
  });
  e.target.classList.add('active');
  
  const filter = e.target.dataset.filter;
  
  if (filter === 'all') {
    displayRestaurants(restaurants);
  } else {
    const filtered = restaurants.filter(r =>
      r.cuisines?.some(c => c.toLowerCase().includes(filter.toLowerCase()))
    );
    displayRestaurants(filtered);
  }
}

// ==================== Cart & Checkout ====================
function addToCart(item) {
  if (!currentUser) {
    window.location.href = 'login.html';
    return;
  }

  const existingItem = cart.find(i => i._id === item._id);
  
  if (existingItem) {
    existingItem.quantity += 1;
  } else {
    cart.push({ ...item, quantity: 1 });
  }
  
  saveCartToStorage();
  updateCartBadge();
  showNotification(`${item.name} added to cart!`, 'success');
}

function checkout() {
  if (!currentUser) {
    window.location.href = 'login.html';
    return;
  }
  
  if (cart.length === 0) {
    showNotification('Cart is empty', 'error');
    return;
  }
  
  // Store cart for checkout page
  localStorage.setItem('checkoutCart', JSON.stringify(cart));
  window.location.href = 'cart.html';
}

function isFavoriteRestaurant(restaurantId) {
  return favoriteRestaurants.some(restaurant => restaurant._id === restaurantId);
}

function toggleFavoriteRestaurant(event, restaurantId) {
  event.stopPropagation();

  if (!currentUser) {
    window.location.href = 'login.html';
    return;
  }

  const restaurant = restaurants.find(item => item._id === restaurantId) ||
    favoriteRestaurants.find(item => item._id === restaurantId);

  if (!restaurant) {
    return;
  }

  const existingIndex = favoriteRestaurants.findIndex(item => item._id === restaurantId);
  if (existingIndex >= 0) {
    favoriteRestaurants.splice(existingIndex, 1);
    showNotification(`${restaurant.name} removed from favorites`, 'info');
  } else {
    favoriteRestaurants.push(restaurant);
    showNotification(`${restaurant.name} added to favorites`, 'success');
  }

  saveFavoritesToStorage();
  displayRestaurants(restaurants);
}

// ==================== Authentication UI ====================
function updateAuthUI() {
  const loginBtn = document.getElementById('loginBtn');
  const signupBtn = document.getElementById('signupBtn');
  const profileBtn = document.getElementById('profileBtn');
  const adminBtn = document.getElementById('adminBtn');
  const restBtn = document.getElementById('restBtn');
  const logoutBtn = document.getElementById('logoutBtn');
  
  if (currentUser) {
    loginBtn.style.display = 'none';
    signupBtn.style.display = 'none';
    profileBtn.textContent = `👤 ${currentUser.name}`;

    // role-specific buttons
    if (adminBtn) adminBtn.style.display = currentUser.userType === 'admin' ? 'block' : 'none';
    if (restBtn) restBtn.style.display = currentUser.userType === 'restaurant' ? 'block' : 'none';
    if (logoutBtn) logoutBtn.style.display = 'block';
  } else {
    loginBtn.style.display = 'block';
    signupBtn.style.display = 'block';
    profileBtn.textContent = '👤 Account';
    if (adminBtn) adminBtn.style.display = 'none';
    if (restBtn) restBtn.style.display = 'none';
    if (logoutBtn) logoutBtn.style.display = 'none';
  }
}

function logout() {
  currentUser = null;
  cart = [];
  localStorage.removeItem('user');
  localStorage.removeItem('token');
  localStorage.removeItem('cart');
  updateAuthUI();
  updateCartBadge();
  // Redirect to the login page after clearing session
  window.location.href = 'login.html';
}

// ==================== Modal Functions ====================
function openModal(modalId) {
  document.getElementById(modalId)?.classList.add('show');
}

function closeModal(modalId) {
  document.getElementById(modalId)?.classList.remove('show');
}

function switchModal(from, to) {
  closeModal(from);
  openModal(to);
}

// ==================== Socket.IO Real-time ====================
function setupSocketListeners() {
  socket.on('order_updated', (data) => {
    showNotification(`Order ${data.orderId}: ${data.status}`, 'info');
  });
  
  socket.on('delivery_tracking', (data) => {
    console.log('Delivery tracking:', data);
  });
  
  socket.on('new_order', (data) => {
    console.log('New order:', data);
  });
}

// ==================== Utilities ====================
function showNotification(message, type = 'info') {
  const notification = document.createElement('div');
  notification.className = `notification ${type}`;
  notification.innerHTML = `
    <strong>${type.charAt(0).toUpperCase() + type.slice(1)}</strong><br>
    ${message}
  `;
  
  document.body.appendChild(notification);
  
  setTimeout(() => {
    notification.style.animation = 'slideOutRight 0.3s';
    setTimeout(() => notification.remove(), 300);
  }, 3000);
}

function saveUserToStorage() {
  if (currentUser) {
    localStorage.setItem('user', JSON.stringify(currentUser));
  }
}

function formatOrderStatus(status) {
  return (status || 'pending')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, char => char.toUpperCase());
}

function saveFavoritesToStorage() {
  localStorage.setItem('favoriteRestaurants', JSON.stringify(favoriteRestaurants));
}

function saveCartToStorage() {
  localStorage.setItem('cart', JSON.stringify(cart));
}

function loadFavoriteMenuItemsFromStorage() {
  const storedItems = localStorage.getItem('favoriteMenuItems');
  if (storedItems) {
    favoriteMenuItems = JSON.parse(storedItems);
  }
}

function loadCartFromStorage() {
  const storedCart = localStorage.getItem('cart');
  if (storedCart) {
    cart = JSON.parse(storedCart);
  }
  updateCartBadge();
}

function loadUserFromStorage() {
  const stored = localStorage.getItem('user');
  if (stored) {
    currentUser = JSON.parse(stored);
    updateAuthUI();
    socket.emit('join_user', currentUser.id);
  }
}

function loadFavoritesFromStorage() {
  const storedFavorites = localStorage.getItem('favoriteRestaurants');
  if (storedFavorites) {
    favoriteRestaurants = JSON.parse(storedFavorites);
  }
}

