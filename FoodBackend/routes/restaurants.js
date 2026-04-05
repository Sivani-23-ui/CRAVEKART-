const express = require('express');
const router = express.Router();
const Restaurant = require('../models/Restaurant');
const Order = require('../models/Order');

// Get all restaurants
router.get('/all', async (req, res) => {
  try {
    const restaurants = await Restaurant.find({ isOpen: true });
    res.json(restaurants);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Search restaurants
router.get('/search/:query', async (req, res) => {
  try {
    const restaurants = await Restaurant.find({
      $or: [
        { name: { $regex: req.params.query, $options: 'i' } },
        { cuisines: { $regex: req.params.query, $options: 'i' } }
      ],
      isOpen: true
    });
    res.json(restaurants);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Admin summary endpoint: returns restaurants with order counts (engagement)
router.get('/summary/all', async (req, res) => {
  try {
    // Aggregate orders per restaurant
    const agg = await Order.aggregate([
      { $group: { _id: '$restaurant', totalOrders: { $sum: 1 } } }
    ]);

    const counts = {};
    agg.forEach(a => { counts[a._id.toString()] = a.totalOrders; });

    const restaurants = await Restaurant.find();

    const result = restaurants.map(r => ({
      id: r._id,
      name: r.name,
      image: r.image,
      rating: r.rating,
      cuisines: r.cuisines,
      totalOrders: counts[r._id.toString()] || 0,
      isOpen: r.isOpen
    }));

    res.json(result);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get restaurant by ID
router.get('/:id', async (req, res) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant) return res.status(404).json({ message: 'Restaurant not found' });
    res.json(restaurant);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create restaurant (Admin only)
router.post('/create', async (req, res) => {
  const restaurant = new Restaurant(req.body);
  try {
    const newRestaurant = await restaurant.save();
    res.status(201).json(newRestaurant);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update restaurant
router.patch('/:id', async (req, res) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant) return res.status(404).json({ message: 'Restaurant not found' });
    
    Object.keys(req.body).forEach(key => {
      restaurant[key] = req.body[key];
    });
    
    const updatedRestaurant = await restaurant.save();
    res.json(updatedRestaurant);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Delete restaurant (Admin only)
router.delete('/:id', async (req, res) => {
  try {
    const restaurant = await Restaurant.findById(req.params.id);
    if (!restaurant) return res.status(404).json({ message: 'Restaurant not found' });

    await Restaurant.deleteOne({ _id: req.params.id });
    // Optionally remove menu items for that restaurant
    const MenuItem = require('../models/MenuItem');
    await MenuItem.deleteMany({ restaurant: req.params.id });

    res.json({ message: 'Restaurant removed' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
