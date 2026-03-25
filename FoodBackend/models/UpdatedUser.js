const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true
  },
  password: {
    type: String,
    required: true
  },
  phone: String,
  profileImage: {
    type: String,
    default: 'https://via.placeholder.com/150?text=Profile'
  },
  addresses: [
    {
      label: String,
      street: String,
      city: String,
      pincode: String,
      isDefault: Boolean
    }
  ],
  savedRestaurants: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Restaurant'
    }
  ],
  savedPaymentMethods: [
    {
      type: String,
      method: String,
      last4: String
    }
  ],
  totalOrders: {
    type: Number,
    default: 0
  },
  totalSpent: {
    type: Number,
    default: 0
  },
  wallet: {
    type: Number,
    default: 0
  },
  notifications: [
    {
      title: String,
      message: String,
      type: String,
      read: Boolean,
      createdAt: {
        type: Date,
        default: Date.now
      }
    }
  ],
  role: {
    type: String,
    enum: ['USER', 'RESTAURANT', 'ADMIN'],
    default: 'USER'
  },
  // Restaurant specific fields
  ownerName: String,
  restaurantName: String,
  restaurantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Restaurant'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  totalOrders: {
    type: Number,
    default: 0
  },
  // Admin fields
  isAdminVerified: {
    type: Boolean,
    default: false
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('UpdatedUser', userSchema);
