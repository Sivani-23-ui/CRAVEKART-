const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/UpdatedUser');
const Restaurant = require('../models/Restaurant');
const { authMiddleware, generateToken } = require('../middleware/auth');

const router = express.Router();

// User/Restaurant Register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, role, ownerName, restaurantName, phone } = req.body;

    // Validate required fields
    if (!name || !email || !password || !role) {
      return res.status(400).json({ message: 'Missing required fields' });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: 'Email already registered' });
    }

    // Validate role
    if (!['USER', 'RESTAURANT', 'ADMIN'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user object
    const userObj = {
      name,
      email,
      password: hashedPassword,
      role,
      phone
    };

    // Add restaurant-specific fields
    if (role === 'RESTAURANT') {
      if (!ownerName || !restaurantName) {
        return res.status(400).json({ message: 'Owner name and restaurant name required for restaurant' });
      }
      userObj.ownerName = ownerName;
      userObj.restaurantName = restaurantName;
      userObj.isActive = true;

      let restaurant = await Restaurant.findOne({ name: restaurantName });
      if (!restaurant) {
        restaurant = await Restaurant.create({
          name: restaurantName,
          description: `${restaurantName} is now serving on CraveKart`,
          cuisines: ['Multi Cuisine'],
          address: 'Restaurant Address',
          phone: phone || '+91 9000000000'
        });
      }
      userObj.restaurantId = restaurant._id;
    }

    if (role === 'ADMIN') {
      userObj.isAdminVerified = true;
    }

    const newUser = new User(userObj);
    await newUser.save();

    const token = generateToken(newUser._id, newUser.role);

    res.status(201).json({
      message: 'Registration successful',
      token,
      user: {
        id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        restaurantName: newUser.restaurantName,
        restaurantId: newUser.restaurantId
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ message: 'Registration failed', error: error.message });
  }
});

// User/Restaurant/Admin Login
router.post('/login', async (req, res) => {
  try {
    const { email, password, role } = req.body;

    // Validate required fields
    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password required' });
    }

    // Find user
    const user = await User.findOne({ email });
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Check password
    let passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch && password === user.password) {
      passwordMatch = true;
      user.password = await bcrypt.hash(password, 10);
      await user.save();
    }
    if (!passwordMatch) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    // Check role if provided
    if (role && user.role !== role) {
      return res.status(403).json({ message: `User is not registered as ${role}` });
    }

    // Check if restaurant/admin account is active
    if (user.role === 'RESTAURANT' && !user.isActive) {
      return res.status(403).json({ message: 'Your restaurant account has been suspended' });
    }

    if (user.role === 'ADMIN' && !user.isAdminVerified) {
      return res.status(403).json({ message: 'Admin account not verified' });
    }

    let restaurantId = user.restaurantId;
    if (user.role === 'RESTAURANT' && !restaurantId) {
      const restaurant = await Restaurant.findOne({
        $or: [
          { name: user.restaurantName },
          { name: user.name }
        ]
      });

      if (restaurant) {
        user.restaurantId = restaurant._id;
        restaurantId = restaurant._id;
        if (!user.restaurantName) {
          user.restaurantName = restaurant.name;
        }
        await user.save();
      }
    }

    const token = generateToken(user._id, user.role);

    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        restaurantName: user.restaurantName,
        restaurantId
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ message: 'Login failed', error: error.message });
  }
});

// Get current user profile
router.get('/profile', async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      return res.status(401).json({ message: 'No token provided' });
    }

    const { verifyToken } = require('../middleware/auth');
    const decoded = require('jsonwebtoken').verify(token, process.env.JWT_SECRET || 'your-secret-key-change-in-production');
    
    const user = await User.findById(decoded.userId).select('-password');
    res.json(user);
  } catch (error) {
    res.status(401).json({ message: 'Invalid token' });
  }
});

// Update current user profile
router.put('/profile', authMiddleware, async (req, res) => {
  try {
    const { name, phone, address } = req.body;
    const user = await User.findById(req.userId);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (typeof name === 'string' && name.trim()) {
      user.name = name.trim();
    }

    if (typeof phone === 'string') {
      user.phone = phone.trim();
    }

    if (typeof address === 'string') {
      const trimmedAddress = address.trim();
      user.addresses = trimmedAddress ? [{
        label: 'Home',
        street: trimmedAddress,
        city: '',
        pincode: '',
        isDefault: true
      }] : [];
    }

    await user.save();

    res.json({
      message: 'Profile updated successfully',
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone || '',
        address: user.addresses?.[0]?.street || '',
        role: user.role,
        restaurantName: user.restaurantName,
        restaurantId: user.restaurantId
      }
    });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ message: 'Failed to update profile', error: error.message });
  }
});

module.exports = router;
