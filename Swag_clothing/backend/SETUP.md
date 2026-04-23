# SWAG Clothing Backend - Setup & Installation Guide

## 🎯 Overview

This is a complete Node.js + Express + Mongoose REST API backend for the SWAG Clothing e-commerce store. It connects to **local MongoDB Compass** database at `mongodb://localhost:27017/SWAG_CLOTHINGX`.

### Database Collections
- **Products** (Cloth) - Clothing items with categories, sizes, colors
- **Users** - Customer and admin accounts
- **Orders** - Order management
- **Inventory** - Stock tracking for products
- **Reviews** - Customer reviews and ratings
- **Offers** - Special offers and promotions
- **Categories** - Product categories
- **Promos** - Promotional codes

---

## ⚙️ Prerequisites

### Required Software
1. **Node.js** (v14+) - [Download](https://nodejs.org/)
2. **MongoDB** (local) - [Download Community Edition](https://www.mongodb.com/try/download/community)
3. **MongoDB Compass** (GUI) - [Download](https://www.mongodb.com/products/compass)
4. **Git** (optional) - [Download](https://git-scm.com/)

### Verify Installation
```bash
node --version      # Should be v14+
npm --version       # Should be v6+
mongod --version    # Should show version info
```

---

## 🚀 Quick Start (5 Minutes)

### 1. **Start MongoDB Server**

**Option A: Using MongoDB Compass (Recommended)**
- Open MongoDB Compass
- Click "Connect" (default: localhost:27017)
- Database `SWAG_CLOTHINGX` will be created automatically

**Option B: Using Command Line**
```bash
# Windows
mongod

# macOS
brew services start mongodb-community

# Linux
sudo systemctl start mongod
```

### 2. **Install Dependencies**

```bash
# Navigate to backend directory
cd backend

# Install all packages
npm install
```

⏳ This will take 1-2 minutes. You should see:
```
added 129 packages in 45s
```

### 3. **Verify Environment Configuration**

Check `.env` file contains:
```env
# MongoDB Compass Local Connection
MONGO_URI=mongodb://localhost:27017/SWAG_CLOTHINGX

# Server Configuration
PORT=5000
NODE_ENV=development

# JWT Secret
JWT_SECRET=your_jwt_secret_key_change_this_in_production

# API Configuration
CORS_ORIGINS=http://localhost:3000,http://localhost:3001,http://localhost:5000
```

### 4. **Start the Backend Server**

**Development Mode (with auto-reload):**
```bash
npm run dev
```

**Production Mode:**
```bash
npm start
```

### ✅ Expected Output:
```
🔄 Attempting to connect to MongoDB Compass...
📍 Connection: mongodb://localhost:27017/SWAG_CLOTHINGX

✅ ═══════════════════════════════════════════
   🗄️  MongoDB Connected Successfully!
   📊 Database: SWAG_CLOTHINGX
   🌐 Host: localhost
   🔌 Port: 27017
═══════════════════════════════════════════

✅ Mongoose connected to MongoDB
📦 Collections: products, users, orders, inventory, reviews, offers

🎯 ═════════════════════════════════════
   🚀 Server running on http://localhost:5000
   📊 Health check: GET http://localhost:5000
   🗄️  Database: MongoDB Compass (Local)
   📍 Connection: mongodb://localhost:27017/SWAG_CLOTHINGX
═════════════════════════════════════
```

---

## 📡 API Endpoints

### Base URL
```
http://localhost:5000/api
```

### Collections & Routes

#### 1. **Products** (`/api/clothes` or `/api/products`)

📝 **GET All Products**
```bash
curl "http://localhost:5000/api/clothes?page=1&limit=10&search=shirt"
```

📝 **GET Product by ID**
```bash
curl "http://localhost:5000/api/clothes/:id"
```

📝 **Create Product**
```bash
curl -X POST "http://localhost:5000/api/clothes" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "T-Shirt",
    "price": 29.99,
    "category": "Shirt",
    "genders": ["Male", "Female", "Unisex"]
  }'
```

📝 **Update Product**
```bash
curl -X PUT "http://localhost:5000/api/clothes/:id" \
  -H "Content-Type: application/json" \
  -d '{"price": 24.99, "stock": 50}'
```

📝 **Delete Product**
```bash
curl -X DELETE "http://localhost:5000/api/clothes/:id"
```

#### 2. **Inventory** (`/api/inventory`)

📝 **GET All Inventory**
```bash
curl "http://localhost:5000/api/inventory?page=1&limit=10"
```

📝 **GET Inventory by Product ID**
```bash
curl "http://localhost:5000/api/inventory/product/:productId"
```

📝 **Create Inventory**
```bash
curl -X POST "http://localhost:5000/api/inventory" \
  -H "Content-Type: application/json" \
  -d '{
    "productId": "645a1c2b3d4e5f6g7h8i9j0k",
    "sku": "SHIRT-001-RED-M",
    "size": "M",
    "color": "Red",
    "quantity": 50,
    "reorderLevel": 10
  }'
```

📝 **Update Inventory**
```bash
curl -X PUT "http://localhost:5000/api/inventory/:id" \
  -H "Content-Type: application/json" \
  -d '{"quantity": 45}'
```

📝 **Delete Inventory**
```bash
curl -X DELETE "http://localhost:5000/api/inventory/:id"
```

#### 3. **Users** (`/api/users`)

📝 **GET All Users**
```bash
curl "http://localhost:5000/api/users"
```

📝 **Get User by ID**
```bash
curl "http://localhost:5000/api/users/:id"
```

📝 **Create User**
```bash
curl -X POST "http://localhost:5000/api/users" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Doe",
    "email": "john@example.com",
    "password": "securePassword123"
  }'
```

#### 4. **Orders** (`/api/orders`)

📝 **GET All Orders**
```bash
curl "http://localhost:5000/api/orders"
```

📝 **Create Order**
```bash
curl -X POST "http://localhost:5000/api/orders" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "645a1c2b3d4e5f6g7h8i9j0k",
    "items": [
      {
        "productId": "645a1c2b3d4e5f6g7h8i9j0l",
        "quantity": 2,
        "price": 29.99
      }
    ],
    "totalAmount": 59.98
  }'
```

#### 5. **Reviews** (`/api/reviews`)

📝 **GET All Reviews**
```bash
curl "http://localhost:5000/api/reviews"
```

📝 **Create Review**
```bash
curl -X POST "http://localhost:5000/api/reviews" \
  -H "Content-Type: application/json" \
  -d '{
    "productId": "645a1c2b3d4e5f6g7h8i9j0k",
    "userId": "645a1c2b3d4e5f6g7h8i9j0l",
    "rating": 5,
    "comment": "Excellent quality!"
  }'
```

#### 6. **Offers** (`/api/offers`)

📝 **GET All Offers**
```bash
curl "http://localhost:5000/api/offers"
```

📝 **Create Offer**
```bash
curl -X POST "http://localhost:5000/api/offers" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Summer Sale",
    "discount": 20,
    "products": ["645a1c2b3d4e5f6g7h8i9j0k", "645a1c2b3d4e5f6g7h8i9j0l"]
  }'
```

#### 7. **Categories** (`/api/categories`)

📝 **GET All Categories**
```bash
curl "http://localhost:5000/api/categories"
```

📝 **Create Category**
```bash
curl -X POST "http://localhost:5000/api/categories" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "T-Shirts",
    "description": "Cotton and casual t-shirts"
  }'
```

---

## 🔍 Health Check

**Check if API is running:**
```bash
curl http://localhost:5000
```

**Expected Response:**
```json
{
  "status": "online",
  "message": "🚀 Swag Clothing API is running",
  "database": "✅ Connected",
  "timestamp": "2024-04-01T10:30:45.123Z",
  "uptime": 145.234
}
```

---

## 📊 MongoDB Compass Usage

### 1. **Connect to Local MongoDB**
   - Open MongoDB Compass
   - Connection String: `mongodb://localhost:27017`
   - Click "Connect"

### 2. **View Your Database**
   - Click on `SWAG_CLOTHINGX` in the left sidebar
   - You'll see all collections

### 3. **Add Data Directly**
   - Expand any collection (e.g., `products`)
   - Click "+" to add new document
   - Edit and save JSON

### 4. **Import Sample Data**
   - Download the seed script
   - Run: `node seed.js`

---

## 🛠️ Project Structure

```
backend/
├── config/
│   ├── database.js       # MongoDB connection configuration
│   ├── constants.js      # Application constants
│   └── envConfig.js      # Environment variable config
├── models/
│   ├── Cloth.js          # Product schema
│   ├── User.js           # User schema
│   ├── Order.js          # Order schema
│   ├── Inventory.js      # Inventory schema
│   ├── Review.js         # Review schema
│   ├── Offer.js          # Offer schema
│   ├── Category.js       # Category schema
│   └── PromoCode.js      # Promo code schema
├── controllers/
│   ├── productsController.js     # Product CRUD operations
│   ├── inventoryController.js    # Inventory CRUD operations
│   └── ... (other controllers)
├── routes/
│   ├── clothes.js        # Product routes
│   ├── inventory.js      # Inventory routes
│   ├── users.js          # User routes
│   ├── orders.js         # Order routes
│   ├── reviews.js        # Review routes
│   ├── offers.js         # Offer routes
│   ├── categories.js     # Category routes
│   └── ... (other routes)
├── middleware/
│   └── errorHandler.js   # Error handling middleware
├── .env                  # Environment variables
├── package.json          # Dependencies
├── server.js             # Main server file
└── README.md            # Documentation
```

---

## 🐛 Troubleshooting

### ❌ MongoDB Connection Error

**Error:** `MongoDB connection error: connect ECONNREFUSED`

**Solution:**
1. Start MongoDB server:
   ```bash
   mongod  # Windows/Mac/Linux
   ```
2. Open MongoDB Compass and verify connection
3. Check `.env` file for correct `MONGO_URI`
4. Restart the backend server

### ❌ Port Already in Use

**Error:** `Error: listen EADDRINUSE: address already in use :::5000`

**Solution:**
```bash
# Kill process using port 5000
# Windows
netstat -ano | findstr :5000
taskkill /PID <PID> /F

# Mac/Linux
lsof -ti:5000 | xargs kill -9

# Or change PORT in .env to 5001
PORT=5001
```

### ❌ CORS Error

**Error:** `Access to XMLHttpRequest at ... from origin ... has been blocked by CORS policy`

**Solution:**
Add your frontend URL to `CORS_ORIGINS` in `.env`:
```env
CORS_ORIGINS=http://localhost:3000,http://localhost:3001
```

### ❌ "Collection Not Found" or Empty Database

**Solution:**
1. Add data via API (POST requests)
2. Or add data directly in MongoDB Compass
3. Or run seed script: `node seed.js`

---

## 📦 Environment Variables (.env)

```env
# MongoDB Connection (Local)
MONGO_URI=mongodb://localhost:27017/SWAG_CLOTHINGX

# Server Configuration
PORT=5000
NODE_ENV=development

# JWT Secret (change in production!)
JWT_SECRET=your_jwt_secret_key_change_this_in_production

# CORS Origins (comma-separated)
CORS_ORIGINS=http://localhost:3000,http://localhost:3001,http://localhost:5000
```

---

## 🔒 Security Notes

⚠️ **IMPORTANT FOR PRODUCTION:**
1. Change `JWT_SECRET` in `.env` to a strong random string
2. Set `NODE_ENV=production`
3. Use environment-specific `.env` files
4. Enable MongoDB authentication
5. Use HTTPS instead of HTTP
6. Add input validation and sanitization
7. Implement rate limiting
8. Use API keys for sensitive endpoints

---

## 📋 Development Workflow

### 1. **Start MongoDB**
```bash
mongod
```

### 2. **Start Backend (in new terminal)**
```bash
npm run dev
```

### 3. **Open MongoDB C compass**
- Connect to `mongodb://localhost:27017`
- Navigate to `SWAG_CLOTHINGX` → collections

### 4. **Test API Endpoints**
- Use Postman, Insomnia, or curl
- Test endpoints from API Endpoints section above

### 5. **Add Frontend**
```bash
# In frontend directory
npm install
npm start
# Frontend will connect to http://localhost:5000/api
```

---

## 🎯 Next Steps

1. ✅ Backend running
2. ✅ MongoDB connected
3. 📝 **Create admin dashboard** to manage products
4. 🛒 **Create frontend store** to display products
5. 💳 Add payment integration (Stripe/PayPal)
6. 📧 Add email notifications
7. 🔐 Add authentication & passwords
8. 📊 Add analytics

---

## 📞 Support & Resources

- [Express.js Documentation](https://expressjs.com/)
- [Mongoose Documentation](https://mongoosejs.com/)
- [MongoDB Documentation](https://docs.mongodb.com/)
- [REST API Best Practices](https://restfulapi.net/)

---

## 📄 License

MIT License - Feel free to use for your projects

---

**Last Updated:** April 2024
**Version:** 1.0.0
