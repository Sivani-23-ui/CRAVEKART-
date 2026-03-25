const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const http = require("http");
const socketIO = require("socket.io");
const bcrypt = require("bcryptjs");

const User = require("./models/UpdatedUser");
const Order = require("./models/Order");
const Restaurant = require("./models/Restaurant");
const MenuItem = require("./models/MenuItem");
const Payment = require("./models/Payment");
const restaurantRoutes = require("./routes/restaurants");
const menuItemRoutes = require("./routes/menuItems");
const orderRoutes = require("./routes/orders");
const authRoutes = require("./routes/auth");
const adminRoutes = require("./routes/admin");

const app = express();
const server = http.createServer(app);
const io = socketIO(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

app.use(cors());
app.use(express.json());

// MongoDB Connection
mongoose.connect("mongodb://127.0.0.1:27017/foodorder")
  .then(() => console.log("✓ MongoDB Connected"))
  .catch(err => {
    console.log("⚠️  MongoDB Not Connected - Running in DEMO MODE");
    console.log("Tip: To use full database features, install MongoDB:");
    console.log("  Windows: Download from https://www.mongodb.com/try/download/community");
    console.log("  Or skip this - app runs with mock data for now!");
  });

// Seed default restaurants, menu items, and demo accounts
async function seedDefaults() {
  try {
    const defaultRestaurants = [
      {
        name: 'Sunny Side Cafe',
        description: 'Cozy cafe with breakfast and brunch favorites',
        image: 'https://images.unsplash.com/photo-1552566626-52f8b828add9?w=400&q=80',
        rating: 4.6,
        deliveryTime: 25,
        deliveryFee: 25,
        minOrder: 150,
        cuisines: ['Cafe', 'Breakfast'],
        address: '123 Morning St',
        phone: '+911234567890'
      },
      {
        name: 'Spice Villa',
        description: 'Authentic Indian flavors and home-style curries',
        image: 'https://images.unsplash.com/photo-1565557623814-550f28beb67f?w=400&q=80',
        rating: 4.5,
        deliveryTime: 35,
        deliveryFee: 30,
        minOrder: 200,
        cuisines: ['Indian', 'Biryani'],
        address: '45 Curry Road',
        phone: '+911098765432'
      },
      {
        name: 'Pizza Planet',
        description: 'Wood-fired pizzas and fresh salads',
        image: 'https://images.unsplash.com/photo-1604329760033-6461648a60da?w=400&q=80',
        rating: 4.7,
        deliveryTime: 30,
        deliveryFee: 20,
        minOrder: 250,
        cuisines: ['Pizza', 'Italian'],
        address: '7 Slice Ave',
        phone: '+919876543210'
      },
      {
        name: 'Dragon Wok',
        description: 'Authentic Chinese cuisine and noodles',
        image: 'https://images.unsplash.com/photo-1609501676725-7186f017a4b5?w=400&q=80',
        rating: 4.4,
        deliveryTime: 28,
        deliveryFee: 25,
        minOrder: 200,
        cuisines: ['Chinese', 'Asian'],
        address: '89 Wok Lane',
        phone: '+918765432109'
      },
      {
        name: 'Burger Barn',
        description: 'Juicy burgers and crispy fries',
        image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=400&q=80',
        rating: 4.3,
        deliveryTime: 20,
        deliveryFee: 15,
        minOrder: 180,
        cuisines: ['Burgers', 'Fast Food'],
        address: '12 Grill Street',
        phone: '+917654321098'
      },
      {
        name: 'Sugar Rush Bakery',
        description: 'Freshly baked cakes, pastries and desserts',
        image: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=400&q=80',
        rating: 4.8,
        deliveryTime: 15,
        deliveryFee: 10,
        minOrder: 150,
        cuisines: ['Desserts', 'Bakery'],
        address: '56 Sweet Lane',
        phone: '+916543210987'
      }
    ];

    const restaurants = [];
    for (const data of defaultRestaurants) {
      let restaurant = await Restaurant.findOne({ name: data.name });
      if (!restaurant) {
        restaurant = await Restaurant.create(data);
      } else {
        Object.assign(restaurant, data);
        await restaurant.save();
      }
      restaurants.push(restaurant);
    }

    const items = [
      // Sunny Side Cafe
      {
        name: 'Fluffy Pancakes',
        description: 'Stack of fluffy pancakes with maple syrup',
        price: 280,
        image: 'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=500&q=80',
        category: 'Breakfast',
        restaurant: restaurants[0]._id,
        isVeg: true,
        rating: 4.7
      },
      {
        name: 'Eggs Benedict',
        description: 'Poached eggs with hollandaise sauce',
        price: 350,
        image: 'https://images.unsplash.com/photo-1585521537230-335ac9d47ef1?w=500&q=80',
        category: 'Breakfast',
        restaurant: restaurants[0]._id,
        isVeg: true,
        rating: 4.8
      },
      {
        name: 'Cappuccino',
        description: 'Classic Italian cappuccino',
        price: 120,
        image: 'https://images.unsplash.com/photo-1517701550927-30cf4ba36efb?w=500&q=80',
        category: 'Beverages',
        restaurant: restaurants[0]._id,
        isVeg: true,
        rating: 4.6
      },
      {
        name: 'Avocado Toast',
        description: 'Smashed avocado on whole grain toast',
        price: 250,
        image: 'https://images.unsplash.com/photo-1514432324607-2e467f4af445?w=500&q=80',
        category: 'Breakfast',
        restaurant: restaurants[0]._id,
        isVeg: true,
        rating: 4.5
      },
      
      // Spice Villa
      {
        name: 'Chicken Biryani',
        description: 'Fragrant basmati rice cooked with tender chicken',
        price: 450,
        image: 'https://images.unsplash.com/photo-1563379091339-03b21ab4a104?w=500&q=80',
        category: 'Biryani',
        restaurant: restaurants[1]._id,
        isVeg: false,
        rating: 4.7
      },
      {
        name: 'Paneer Tikka',
        description: 'Cottage cheese marinated in yogurt and spices',
        price: 380,
        image: 'https://images.unsplash.com/photo-1585238341710-4913a4a9c02f?w=500&q=80',
        category: 'Appetizers',
        restaurant: restaurants[1]._id,
        isVeg: true,
        rating: 4.6
      },
      {
        name: 'Butter Chicken',
        description: 'Tender chicken in creamy tomato butter sauce',
        price: 420,
        image: 'https://images.unsplash.com/photo-1598944150309-5d0b76d07e66?w=500&q=80',
        category: 'Curries',
        restaurant: restaurants[1]._id,
        isVeg: false,
        rating: 4.8
      },
      {
        name: 'Garlic Naan',
        description: 'Soft naan bread with garlic and butter',
        price: 90,
        image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500&q=80',
        category: 'Bread',
        restaurant: restaurants[1]._id,
        isVeg: true,
        rating: 4.5
      },

      // Pizza Planet
      {
        name: 'Margherita Pizza',
        description: 'Fresh mozzarella, basil, tomato sauce',
        price: 350,
        image: 'https://images.unsplash.com/photo-1548365328-9f1b1f2f3c2a?w=500&q=80',
        category: 'Pizza',
        restaurant: restaurants[2]._id,
        isVeg: true,
        rating: 4.6
      },
      {
        name: 'Pepperoni Pizza',
        description: 'Classic pepperoni with mozzarella',
        price: 400,
        image: 'https://images.unsplash.com/photo-1595521624897-a26c7ca7e5f8?w=500&q=80',
        category: 'Pizza',
        restaurant: restaurants[2]._id,
        isVeg: false,
        rating: 4.7
      },
      {
        name: 'Veggie Supreme',
        description: 'Mixed vegetables with herbs',
        price: 320,
        image: 'https://images.unsplash.com/photo-1604068549290-dea0e4a305ca?w=500&q=80',
        category: 'Pizza',
        restaurant: restaurants[2]._id,
        isVeg: true,
        rating: 4.5
      },
      {
        name: 'Caesar Salad',
        description: 'Crispy romaine with parmesan and croutons',
        price: 280,
        image: 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=500&q=80',
        category: 'Salads',
        restaurant: restaurants[2]._id,
        isVeg: true,
        rating: 4.4
      },

      // Dragon Wok
      {
        name: 'Hakka Noodles',
        description: 'Stir-fried noodles with vegetables and soy sauce',
        price: 280,
        image: 'https://images.unsplash.com/photo-1569718776969-2a8370e01a01?w=500&q=80',
        category: 'Noodles',
        restaurant: restaurants[3]._id,
        isVeg: true,
        rating: 4.5
      },
      {
        name: 'Chicken Fried Rice',
        description: 'Basmati rice stir-fried with chicken',
        price: 320,
        image: 'https://images.unsplash.com/photo-1609501676725-7186f017a4b5?w=500&q=80',
        category: 'Rice',
        restaurant: restaurants[3]._id,
        isVeg: false,
        rating: 4.6
      },
      {
        name: 'Manchurian Chicken',
        description: 'Crispy chicken in tangy manchurian sauce',
        price: 350,
        image: 'https://images.unsplash.com/photo-1606787620891-7f5e4b0b7f5f?w=500&q=80',
        category: 'Curries',
        restaurant: restaurants[3]._id,
        isVeg: false,
        rating: 4.7
      },
      {
        name: 'Spring Rolls',
        description: 'Crispy spring rolls with sweet sauce',
        price: 200,
        image: 'https://images.unsplash.com/photo-1618103521773-0427ccee21d4?w=500&q=80',
        category: 'Appetizers',
        restaurant: restaurants[3]._id,
        isVeg: true,
        rating: 4.4
      },

      // Burger Barn
      {
        name: 'Classic Cheeseburger',
        description: 'Beef patty with cheddar cheese and pickles',
        price: 280,
        image: 'https://images.unsplash.com/photo-1568901346375-23c9450c58cd?w=500&q=80',
        category: 'Burgers',
        restaurant: restaurants[4]._id,
        isVeg: false,
        rating: 4.6
      },
      {
        name: 'Spicy Veggie Burger',
        description: 'Plant-based burger with jalapenos',
        price: 260,
        image: 'https://images.unsplash.com/photo-1585238341710-4913a4a9c02f?w=500&q=80',
        category: 'Burgers',
        restaurant: restaurants[4]._id,
        isVeg: true,
        rating: 4.5
      },
      {
        name: 'French Fries',
        description: 'Crispy golden fries with salt',
        price: 120,
        image: 'https://images.unsplash.com/photo-1585504198199-20277f509ad1?w=500&q=80',
        category: 'Sides',
        restaurant: restaurants[4]._id,
        isVeg: true,
        rating: 4.7
      },
      {
        name: 'Milkshake',
        description: 'Vanilla, Chocolate or Strawberry',
        price: 150,
        image: 'https://images.unsplash.com/photo-1579954614171-b6f27859a04a?w=500&q=80',
        category: 'Beverages',
        restaurant: restaurants[4]._id,
        isVeg: true,
        rating: 4.6
      },

      // Sugar Rush Bakery
      {
        name: 'Chocolate Cake',
        description: 'Rich chocolate cake with frosting',
        price: 350,
        image: 'https://images.unsplash.com/photo-1578985545062-69928b1d9587?w=500&q=80',
        category: 'Cakes',
        restaurant: restaurants[5]._id,
        isVeg: true,
        rating: 4.8
      },
      {
        name: 'Croissant',
        description: 'Buttery and flaky croissant',
        price: 120,
        image: 'https://images.unsplash.com/photo-1535920527894-b400b19cccc1?w=500&q=80',
        category: 'Pastries',
        restaurant: restaurants[5]._id,
        isVeg: true,
        rating: 4.7
      },
      {
        name: 'Strawberry Donut',
        description: 'Soft donut with strawberry glaze',
        price: 100,
        image: 'https://images.unsplash.com/photo-1585350740067-9c4f8f5d4e59?w=500&q=80',
        category: 'Pastries',
        restaurant: restaurants[5]._id,
        isVeg: true,
        rating: 4.6
      },
      {
        name: 'Cheesecake Slice',
        description: 'Creamy cheesecake with cherry topping',
        price: 280,
        image: 'https://images.unsplash.com/photo-1590508774053-a85c8e62f18f?w=500&q=80',
        category: 'Cakes',
        restaurant: restaurants[5]._id,
        isVeg: true,
        rating: 4.9
      }
    ];

    for (const item of items) {
      const existingItem = await MenuItem.findOne({
        name: item.name,
        restaurant: item.restaurant
      });

      if (!existingItem) {
        await MenuItem.create(item);
      }
    }

    // Create default restaurant owner users
    const restaurantOwners = [
      { email: 'restaurant1@cravekart.com', password: 'rest123', name: 'Sunny Side Manager', ownerName: 'Aarav Mehta', restaurantName: 'Sunny Side Cafe', restaurantId: restaurants[0]._id },
      { email: 'restaurant2@cravekart.com', password: 'rest123', name: 'Spice Villa Manager', ownerName: 'Diya Reddy', restaurantName: 'Spice Villa', restaurantId: restaurants[1]._id },
      { email: 'restaurant3@cravekart.com', password: 'rest123', name: 'Pizza Planet Manager', ownerName: 'Rohan Kapoor', restaurantName: 'Pizza Planet', restaurantId: restaurants[2]._id },
      { email: 'restaurant4@cravekart.com', password: 'rest123', name: 'Dragon Wok Manager', ownerName: 'Neha Shah', restaurantName: 'Dragon Wok', restaurantId: restaurants[3]._id },
      { email: 'restaurant5@cravekart.com', password: 'rest123', name: 'Burger Barn Manager', ownerName: 'Kabir Singh', restaurantName: 'Burger Barn', restaurantId: restaurants[4]._id },
      { email: 'restaurant6@cravekart.com', password: 'rest123', name: 'Sugar Rush Manager', ownerName: 'Isha Nair', restaurantName: 'Sugar Rush Bakery', restaurantId: restaurants[5]._id }
    ];

    for (let i = 0; i < restaurantOwners.length; i++) {
      const ownerData = restaurantOwners[i];
      const existing = await User.findOne({ email: ownerData.email });
      const hashedPassword = await bcrypt.hash(ownerData.password, 10);

      if (!existing) {
        const owner = new User({
          name: ownerData.name,
          email: ownerData.email,
          password: hashedPassword,
          role: 'RESTAURANT',
          ownerName: ownerData.ownerName,
          restaurantName: ownerData.restaurantName,
          restaurantId: ownerData.restaurantId,
          isActive: true
        });
        await owner.save();
      } else {
        existing.name = ownerData.name;
        existing.password = hashedPassword;
        existing.role = 'RESTAURANT';
        existing.ownerName = ownerData.ownerName;
        existing.restaurantName = ownerData.restaurantName;
        existing.restaurantId = ownerData.restaurantId;
        existing.isActive = true;
        await existing.save();
      }
    }

    // Create a default admin user if none exists
    const adminExists = await User.findOne({ email: 'admin@cravekart.com' });
    if (!adminExists) {
      const admin = new User({
        name: 'Platform Admin',
        email: 'admin@cravekart.com',
        password: await bcrypt.hash('admin123', 10),
        role: 'ADMIN',
        isAdminVerified: true
      });
      await admin.save();
    } else {
      adminExists.name = 'Platform Admin';
      adminExists.password = await bcrypt.hash('admin123', 10);
      adminExists.role = 'ADMIN';
      adminExists.isAdminVerified = true;
      await adminExists.save();
    }

    console.log('✓ Seeded 6 restaurants, 24+ items, and default users');
  } catch (err) {
    console.log('Seed error:', err.message);
  }
}

// Run seeding shortly after DB connects (non-blocking)
setTimeout(() => seedDefaults().catch(()=>{}), 2000);

// Routes
app.get("/", (req, res) => {
  res.send("🍕 CraveKart Food Ordering Backend Running");
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/restaurants", restaurantRoutes);
app.use("/api/menu", menuItemRoutes);
app.use("/api/orders", orderRoutes);

// WebSocket Events for Real-time Updates
io.on("connection", (socket) => {
  console.log(`✓ User connected: ${socket.id}`);

  // User joins a room for their orders
  socket.on("join_user", (userId) => {
    socket.join(`user_${userId}`);
    console.log(`User ${userId} joined their order room`);
  });

  // Restaurant joins their order room
  socket.on("join_restaurant", (restaurantId) => {
    socket.join(`restaurant_${restaurantId}`);
    console.log(`Restaurant ${restaurantId} joined their room`);
  });

  // Delivery partner tracks their orders
  socket.on("delivery_partner_online", (partnerId, location) => {
    socket.join(`delivery_${partnerId}`);
    io.emit("delivery_partner_status", {
      partnerId,
      status: "online",
      location
    });
  });

  // Order status update from restaurant
  socket.on("order_status_update", (orderData) => {
    const { orderId, status, userId, restaurantId } = orderData;
    
    // Notify user
    io.to(`user_${userId}`).emit("order_updated", {
      orderId,
      status,
      message: `Order status: ${status}`
    });
    
    // Notify restaurant
    io.to(`restaurant_${restaurantId}`).emit("order_notification", orderData);
  });

  // Delivery partner location update
  socket.on("delivery_location_update", (orderId, location, partnerId) => {
    io.emit("delivery_tracking", {
      orderId,
      location,
      partnerId
    });
  });

  // Order placed notification
  socket.on("order_placed", (orderData) => {
    io.to(`restaurant_${orderData.restaurantId}`).emit("new_order", orderData);
  });

  // Chat between customer and delivery
  socket.on("send_message", (message) => {
    io.emit("receive_message", message);
  });

  socket.on("disconnect", () => {
    console.log(`✗ User disconnected: ${socket.id}`);
  });
});

const PORT = 5000;
server.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
