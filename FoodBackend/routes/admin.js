const express = require('express');
const { authMiddleware, checkRole } = require('../middleware/auth');
const User = require('../models/UpdatedUser');
const Order = require('../models/Order');
const Restaurant = require('../models/Restaurant');

const router = express.Router();

// Apply auth middleware to all admin routes
router.use(authMiddleware);
router.use(checkRole(['ADMIN']));

// Get dashboard stats
router.get('/stats', async (req, res) => {
  try {
    const totalUsers = await User.countDocuments({ role: 'USER' });
    const totalRestaurants = await User.countDocuments({ role: 'RESTAURANT', isActive: true });
    const totalOrders = await Order.countDocuments();
    
    // Calculate total revenue
    const revenueData = await Order.aggregate([
      { $group: { _id: null, totalRevenue: { $sum: '$finalAmount' } } }
    ]);
    const totalRevenue = revenueData[0]?.totalRevenue || 0;

    // Get data for last 30 days
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const recentOrders = await Order.countDocuments({ createdAt: { $gte: thirtyDaysAgo } });

    res.json({
      totalUsers,
      totalRestaurants,
      totalOrders,
      totalRevenue,
      recentOrders,
      dashboardData: {
        usersCount: totalUsers,
        restaurantsCount: totalRestaurants,
        ordersCount: totalOrders,
        revenue: totalRevenue
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch stats', error: error.message });
  }
});

// Get all restaurants with analytics
router.get('/restaurants', async (req, res) => {
  try {
    const restaurants = await User.find({ role: 'RESTAURANT' }).select('-password');
    
    // Add engagement stats and revenue
    const restaurantsWithStats = await Promise.all(
      restaurants.map(async (restaurant) => {
        const restaurantEntityId = restaurant.restaurantId || restaurant._id;
        // Total orders for the restaurant
        const totalOrders = await Order.countDocuments({
          restaurant: restaurantEntityId
        });

        // Total revenue
        const revenueData = await Order.aggregate([
          { $match: { restaurant: restaurantEntityId } },
          { $group: { _id: null, totalRevenue: { $sum: '$finalAmount' } } }
        ]);
        const totalRevenue = revenueData[0]?.totalRevenue || 0;

        // Rating
        const rating = restaurant.rating || 4.5;

        return {
          _id: restaurant._id,
          name: restaurant.name || restaurant.restaurantName,
          restaurantName: restaurant.restaurantName || restaurant.name,
          ownerName: restaurant.ownerName,
          isActive: restaurant.isActive,
          email: restaurant.email,
          orderCount: totalOrders,
          totalRevenue: totalRevenue,
          rating: rating
        };
      })
    );

    res.json(restaurantsWithStats);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch restaurants', error: error.message });
  }
});

// Get recent orders (latest N)
router.get('/orders', async (req, res) => {
  try {
    const limit = req.query.limit || 20;
    const orders = await Order.find()
      .sort({ createdAt: -1 })
      .limit(parseInt(limit))
      .populate('restaurant', 'restaurantName')
      .populate('user', 'name');

    const formattedOrders = orders.map(o => ({
      _id: o._id,
      restaurantName: o.restaurant?.restaurantName || 'Unknown',
      userName: o.user?.name || 'N/A',
      finalAmount: o.finalAmount,
      status: o.status,
      createdAt: o.createdAt
    }));

    res.json(formattedOrders);
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch orders', error: error.message });
  }
});

// Get engagement analytics
router.get('/analytics', async (req, res) => {
  try {
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    // Orders per month
    const ordersPerMonth = await Order.aggregate([
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m', date: '$createdAt' } },
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    // Low engagement restaurants (less than 5 orders in last 30 days)
    const allRestaurants = await User.find({ role: 'RESTAURANT' });
    const lowEngagementRestaurants = [];

    for (let restaurant of allRestaurants) {
      const restaurantEntityId = restaurant.restaurantId || restaurant._id;
      const recentOrders = await Order.countDocuments({
        restaurant: restaurantEntityId,
        createdAt: { $gte: thirtyDaysAgo }
      });

      if (recentOrders < 5) {
        lowEngagementRestaurants.push({
          _id: restaurant._id,
          name: restaurant.restaurantName || restaurant.name,
          orders: recentOrders,
          rating: 4.5
        });
      }
    }

    res.json({
      ordersPerMonth,
      lowEngagementRestaurants,
      totalLowEngagement: lowEngagementRestaurants.length
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch analytics', error: error.message });
  }
});

// Suspend low engagement restaurant
router.put('/restaurant/:id/suspend', async (req, res) => {
  try {
    const restaurant = await User.findById(req.params.id);
    
    if (!restaurant || restaurant.role !== 'RESTAURANT') {
      return res.status(404).json({ message: 'Restaurant not found' });
    }

    restaurant.isActive = false;
    await restaurant.save();

    res.json({ 
      message: 'Restaurant suspended due to low engagement',
      restaurant: {
        id: restaurant._id,
        name: restaurant.restaurantName,
        isActive: restaurant.isActive
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to suspend restaurant', error: error.message });
  }
});

// Delete/Remove restaurant - supports both /restaurant/:id and /restaurants/:id
router.delete('/restaurants/:id', async (req, res) => {
  try {
    const restaurant = await User.findByIdAndDelete(req.params.id);
    
    if (!restaurant) {
      return res.status(404).json({ message: 'Restaurant not found' });
    }

    res.json({ message: 'Restaurant removed successfully', restaurant });
  } catch (error) {
    res.status(500).json({ message: 'Failed to remove restaurant', error: error.message });
  }
});

// Alias for /restaurant/:id DELETE
router.delete('/restaurant/:id', async (req, res) => {
  try {
    const restaurant = await User.findByIdAndDelete(req.params.id);
    
    if (!restaurant) {
      return res.status(404).json({ message: 'Restaurant not found' });
    }

    res.json({ message: 'Restaurant removed successfully', restaurant });
  } catch (error) {
    res.status(500).json({ message: 'Failed to remove restaurant', error: error.message });
  }
});

// Reactivate suspended restaurant
router.put('/restaurant/:id/reactivate', async (req, res) => {
  try {
    const restaurant = await User.findById(req.params.id);
    
    if (!restaurant) {
      return res.status(404).json({ message: 'Restaurant not found' });
    }

    restaurant.isActive = true;
    await restaurant.save();

    res.json({ 
      message: 'Restaurant reactivated',
      restaurant: {
        id: restaurant._id,
        name: restaurant.restaurantName,
        isActive: restaurant.isActive
      }
    });
  } catch (error) {
    res.status(500).json({ message: 'Failed to reactivate restaurant', error: error.message });
  }
});

module.exports = router;
