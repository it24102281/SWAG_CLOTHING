# ✅ SWAG Clothing Backend - Complete Setup Checklist

## 📋 Setup Verification Checklist

Before running your backend, verify you have completed all these steps:

### ✓ Step 1: Prerequisites Installed
- [ ] **Node.js v14+** installed (`node --version`)
- [ ] **npm v6+** installed (`npm --version`)
- [ ] **MongoDB** installed or running
- [ ] **MongoDB Compass** installed

### ✓ Step 2: MongoDB Running
- [ ] MongoDB Server is running (mongod process or MongoDB Compass)
- [ ] MongoDB Compass is showing connection at localhost:27017
- [ ] You can see/create `SWAG_CLOTHINGX` database

### ✓ Step 3: Project Files
- [ ] All files created in `backend/` directory:
  - [ ] `package.json` ✅
  - [ ] `.env` ✅
  - [ ] `server.js` ✅
  - [ ] `config/database.js` ✅
  - [ ] `config/constants.js` ✅
  - [ ] `config/envConfig.js` ✅
  - [ ] Models in `models/` folder:
    - [ ] `Cloth.js` ✅
    - [ ] `User.js` ✅
    - [ ] `Order.js` ✅
    - [ ] `Inventory.js` ✅
    - [ ] `Review.js` ✅
    - [ ] `Offer.js` ✅
    - [ ] `Category.js` ✅
    - [ ] `PromoCode.js` ✅
  - [ ] Controllers in `controllers/` folder:
    - [ ] `productsController.js` ✅
    - [ ] `inventoryController.js` ✅
  - [ ] Routes in `routes/` folder:
    - [ ] `clothes.js` ✅
    - [ ] `inventory.js` ✅
    - [ ] `users.js` ✅
    - [ ] `orders.js` ✅
    - [ ] `reviews.js` ✅
    - [ ] `offers.js` ✅
    - [ ] `categories.js` ✅
    - [ ] `promos.js` ✅

### ✓ Step 4: Environment Configuration
- [ ] `.env` file updated with:
  ```
  MONGO_URI=mongodb://localhost:27017/SWAG_CLOTHINGX
  PORT=5000
  NODE_ENV=development
  JWT_SECRET=your_jwt_secret_key_change_this_in_production
  CORS_ORIGINS=http://localhost:3000,http://localhost:3001,http://localhost:5000
  ```

### ✓ Step 5: Dependencies Installed
- [ ] Run: `npm install`
- [ ] All packages installed successfully
- [ ] Check `node_modules/` folder exists
- [ ] Check `package-lock.json` created

---

## 🚀 Quick Start Commands

### 1. Navigate to Backend
```bash
cd backend
```

### 2. Install Dependencies
```bash
npm install
```

### 3. Start MongoDB
```bash
# Make sure MongoDB is running
mongod
# Or open MongoDB Compass
```

### 4. Start Backend Server
```bash
# Development (auto-reload)
npm run dev

# OR Production
npm start
```

### Expected Output:
```
🔄 Attempting to connect to MongoDB Compass...
📍 Connection: mongodb://localhost:27017/SWAG_CLOTHINGX

✅ ═══════════════════════════════════════════
   🗄️  MongoDB Connected Successfully!
   📊 Database: SWAG_CLOTHINGX
   🌐 Host: localhost:27017
═══════════════════════════════════════════

✅ Mongoose connected to MongoDB
📦 Collections: products, users, orders, inventory, reviews, offers

🎯 ═════════════════════════════════════
   🚀 Server running on http://localhost:5000
```

---

## 🧪 Quick Test

### Test 1: Health Check
```bash
curl http://localhost:5000
```

Should return:
```json
{
  "status": "online",
  "message": "🚀 Swag Clothing API is running",
  "database": "✅ Connected",
  "timestamp": "2024-04-01T10:30:45.123Z"
}
```

### Test 2: Create Product
```bash
curl -X POST http://localhost:5000/api/clothes \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test T-Shirt",
    "price": 29.99,
    "category": "T-shirt",
    "stock": 100
  }'
```

Should return product with `_id` field.

### Test 3: Get All Products
```bash
curl http://localhost:5000/api/clothes
```

Should return array of products.

### Test 4: Verify in MongoDB Compass
1. Open MongoDB Compass
2. Connect to `mongodb://localhost:27017`
3. Go to `SWAG_CLOTHINGX` → `clothes` collection
4. You should see your test product!

---

## 📁 Project Structure Summary

```
backend/
├── config/
│   ├── database.js          # MongoDB connection
│   ├── constants.js         # App constants
│   └── envConfig.js         # Env variables
├── models/                  # Mongoose Schemas
│   ├── Cloth.js            # Products ✅
│   ├── User.js             # Users ✅
│   ├── Order.js            # Orders ✅
│   ├── Inventory.js        # Inventory ✅
│   ├── Review.js           # Reviews ✅
│   ├── Offer.js            # Offers ✅
│   ├── Category.js         # Categories ✅
│   └── PromoCode.js        # Promos ✅
├── controllers/            # Business Logic
│   ├── productsController.js     # Product CRUD ✅
│   ├── inventoryController.js    # Inventory CRUD ✅
│   └── ... (other controllers)
├── routes/                 # API Endpoints
│   ├── clothes.js
│   ├── inventory.js        # Routes ✅
│   ├── users.js
│   ├── orders.js
│   ├── reviews.js
│   ├── offers.js
│   ├── categories.js
│   └── promos.js
├── middleware/
│   └── errorHandler.js
├── .env                    # Environment variables ✅
├── package.json            # Dependencies ✅
├── server.js               # Main server file
├── SETUP.md               # Setup guide
├── TESTING.md             # Testing guide
├── API_REFERENCE.md       # API documentation
└── README.md              # Project readme
```

---

## 📊 Database Collections

Your MongoDB `SWAG_CLOTHINGX` database contains these collections:

| Collection | Purpose | Documents |
|-----------|---------|-----------|
| **clothes** | Products/Inventory items | Shirts, pants, etc. |
| **users** | Customers and admins | Email, password, profile |
| **orders** | Customer orders | Order items, amount, status |
| **inventory** | Stock management | Quantity, reorder level, SKU |
| **reviews** | Product reviews | Rating, comment, verified |
| **offers** | Special offers | Discount, products, dates |
| **categories** | Product categories | Category name, description |
| **promos** | Promo codes | Code, discount, expiry |

---

## 🔌 API Endpoints Summary

### Base URL: `http://localhost:5000/api`

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/clothes` | GET | Get all products |
| `/clothes` | POST | Create product |
| `/clothes/:id` | GET | Get single product |
| `/clothes/:id` | PUT | Update product |
| `/clothes/:id` | DELETE | Delete product |
| `/inventory` | GET | Get all inventory |
| `/inventory` | POST | Create inventory |
| `/inventory/:id` | PUT | Update inventory |
| `/inventory/:id` | DELETE | Delete inventory |
| `/users` | GET/POST/PUT/DELETE | User management |
| `/orders` | GET/POST/PUT/DELETE | Order management |
| `/reviews` | GET/POST/PUT/DELETE | Review management |
| `/offers` | GET/POST/PUT/DELETE | Offer management |
| `/categories` | GET/POST/PUT/DELETE | Category management |
| `/promos` | GET/POST/PUT/DELETE | Promo management |

---

## 🛠️ Development Tools Setup

### Option 1: Postman (Recommended)
1. Download: [postman.com](https://www.postman.com/downloads/)
2. Create new request
3. Test endpoints

### Option 2: Insomnia
1. Download: [insomnia.rest](https://insomnia.rest/download)
2. Create new request
3. Test endpoints

### Option 3: VS Code Extension
1. Install **Thunder Client** extension
2. Use Thunder Client tab in VS Code
3. Test endpoints

### Option 4: Command Line (cURL)
- Already installed on most systems
- Use curl commands from TESTING.md

---

## 🚨 Troubleshooting

### Problem: "ECONNREFUSED" - MongoDB not connecting
**Solution:**
1. Ensure MongoDB is running: `mongod`
2. Check `.env` has correct `MONGO_URI`
3. Verify MongoDB Compass shows connection at localhost:27017

### Problem: "Port 5000 already in use"
**Solution:**
```bash
# Change PORT in .env to 5001
PORT=5001

# Or kill process using port 5000
# Windows: netstat -ano | findstr :5000
# Mac/Linux: lsof -ti:5000 | xargs kill -9
```

### Problem: "Cannot find module"
**Solution:**
```bash
# Reinstall dependencies
rm -rf node_modules/
npm install
```

### Problem: No collections in MongoDB
**Solution:**
1. Create a product via API (POST /api/clothes)
2. Collections are created automatically on first insert
3. Refresh MongoDB Compass to see them

### Problem: API returns 404
**Solution:**
- Check URL spelling and endpoint path
- Verify server is running
- Check route files are properly imported in server.js

---

## 📚 Documentation Files

Your backend includes these documentation files:

### 1. **SETUP.md** (This File)
- Complete setup guide
- Troubleshooting tips
- Project structure

### 2. **API_REFERENCE.md**
- Detailed endpoint documentation
- Request/response examples
- Query parameters

### 3. **TESTING.md**
- How to test API with cURL, Postman, etc.
- Step-by-step Postman guide
- Debug tips

### 4. **server.js**
- Main server file
- Configuration and middleware setup
- Route mounting

---

## 🎯 Next Steps

### ✅ What You Have Now
- ✅ Express server running
- ✅ MongoDB connected
- ✅ All models defined
- ✅ CRUD APIs for all collections
- ✅ Error handling
- ✅ Console logging

### 🔄 What's Next

1. **Create Admin Dashboard**
   - Add products
   - Manage inventory
   - View orders
   - Update offers

2. **Create Frontend Store**
   - Display products
   - Shopping cart
   - Checkout

3. **Add Authentication**
   - User login/registration
   - JWT tokens
   - Protected routes

4. **Payment Integration**
   - Stripe or PayPal
   - Order processing
   - Payment confirmation

5. **Notifications**
   - Email notifications
   - Order status updates
   - Review alerts

6. **Analytics**
   - Sales dashboard
   - Product stats
   - User activity

---

## 🔐 Security Checklist

For production deployment:

- [ ] Change `JWT_SECRET` in `.env` to a strong random string
- [ ] Set `NODE_ENV=production`
- [ ] Enable MongoDB authentication
- [ ] Use HTTPS instead of HTTP
- [ ] Add input validation
- [ ] Implement rate limiting
- [ ] Use API keys for sensitive endpoints
- [ ] Enable CORS properly
- [ ] Add request logging
- [ ] Use environment-specific configs

---

## 📞 Quick Support

### Check Backend Logs
```bash
# In the terminal where backend is running
# Look for error messages marked with ❌
```

### Check MongoDB Compass
1. Open MongoDB Compass
2. View `SWAG_CLOTHINGX` database
3. Inspect collections and documents
4. Verify data saved correctly

### Test API
```bash
curl http://localhost:5000
# Should show "online" status
```

---

## 📄 Files Created/Updated

### ✅ Created Files
- ✅ `config/database.js` - MongoDB connection
- ✅ `models/Inventory.js` - Inventory schema
- ✅ `controllers/productsController.js` - Product CRUD
- ✅ `controllers/inventoryController.js` - Inventory CRUD
- ✅ `routes/inventory.js` - Inventory endpoints
- ✅ `SETUP.md` - This setup guide
- ✅ `API_REFERENCE.md` - API documentation
- ✅ `TESTING.md` - Testing guide

### ✅ Updated Files
- ✅ `.env` - Local MongoDB URI
- ✅ `package.json` - Added dev script with nodemon
- ✅ `server.js` - Added inventory routes and local MongoDB info

### ✅ Existing Files (Working)
- ✅ `models/Cloth.js`, `User.js`, `Order.js`, etc.
- ✅ `routes/clothes.js`, `users.js`, `orders.js`, etc.
- ✅ `controllers/` - All other controllers

---

## ✨ Summary

Your **SWAG Clothing Backend** is now:
- ✅ Connected to local MongoDB Compass
- ✅ Running on `http://localhost:5000`
- ✅ Compatible with admin dashboard
- ✅ Ready for frontend integration
- ✅ Fully documented

**Start developing your admin dashboard and frontend store!**

---

**Last Updated:** April 2024
**Status:** Ready for Development ✅
