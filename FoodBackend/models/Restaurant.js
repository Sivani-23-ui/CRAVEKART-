const mongoose = require('mongoose');

const restaurantSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    default: ''
  },
  image: {
    type: String,
    default: 'https://via.placeholder.com/300x200?text=Restaurant'
  },
  rating: {
    type: Number,
    default: 4.5,
    min: 1,
    max: 5
  },
  deliveryTime: {
    type: Number,
    default: 30
  },
  deliveryFee: {
    type: Number,
    default: 20
  },
  minOrder: {
    type: Number,
    default: 100
  },
  cuisines: [String],
  address: String,
  phone: String,
  isOpen: {
    type: Boolean,
    default: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('Restaurant', restaurantSchema);
