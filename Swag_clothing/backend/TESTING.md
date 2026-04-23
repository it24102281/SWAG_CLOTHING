# 🧪 API Testing Guide

## Testing Options

Choose one of these tools to test your API:

### 1. **cURL** (Command Line)
### 2. **Postman** (GUI - Recommended)
### 3. **Insomnia** (Alternative GUI)
### 4. **Thunder Client** (VS Code Extension)

---

## ✅ Health Check Test

Test if your backend is running and connected to MongoDB:

### cURL
```bash
curl http://localhost:5000
```

### Expected Response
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

## 🏷️ PRODUCTS Testing

### 1. GET All Products

#### cURL
```bash
curl http://localhost:5000/api/clothes
```

#### Postman
- Method: **GET**
- URL: `http://localhost:5000/api/clothes`
- Click **Send**

#### With Pagination & Search
```bash
curl "http://localhost:5000/api/clothes?page=1&limit=5&search=shirt"
```

---

### 2. CREATE Product

#### cURL
```bash
curl -X POST http://localhost:5000/api/clothes \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Summer T-Shirt",
    "price": 29.99,
    "category": "T-shirt",
    "description": "Comfortable cotton t-shirt",
    "genders": ["Male", "Female", "Unisex"],
    "sizes": ["S", "M", "L", "XL"],
    "stock": 100
  }'
```

#### Postman
1. Method: **POST**
2. URL: `http://localhost:5000/api/clothes`
3. Go to **Body** tab
4. Click **raw** → select **JSON**
5. Paste this JSON:
```json
{
  "name": "Summer T-Shirt",
  "price": 29.99,
  "category": "T-shirt",
  "description": "Comfortable cotton t-shirt",
  "genders": ["Male", "Female", "Unisex"],
  "sizes": ["S", "M", "L", "XL"],
  "stock": 100
}
```
6. Click **Send**

#### Expected Response (201 Created)
```json
{
  "success": true,
  "data": {
    "_id": "645a1c2b3d4e5f6g7h8i9j0k",
    "name": "Summer T-Shirt",
    "price": 29.99,
    "category": "T-shirt",
    "stock": 100,
    "createdAt": "2024-04-01T10:30:45.123Z",
    "updatedAt": "2024-04-01T10:30:45.123Z"
  }
}
```

---

### 3. GET Single Product by ID

Save the `_id` from the CREATE response above, then:

#### cURL (replace :id with actual ID)
```bash
curl http://localhost:5000/api/clothes/645a1c2b3d4e5f6g7h8i9j0k
```

#### Postman
1. Method: **GET**
2. URL: `http://localhost:5000/api/clothes/645a1c2b3d4e5f6g7h8i9j0k`
3. Click **Send**

---

### 4. UPDATE Product

#### cURL
```bash
curl -X PUT http://localhost:5000/api/clothes/645a1c2b3d4e5f6g7h8i9j0k \
  -H "Content-Type: application/json" \
  -d '{
    "price": 24.99,
    "stock": 75,
    "isFeatured": true
  }'
```

#### Postman
1. Method: **PUT**
2. URL: `http://localhost:5000/api/clothes/645a1c2b3d4e5f6g7h8i9j0k`
3. Go to **Body** → **raw** → **JSON**
4. Paste:
```json
{
  "price": 24.99,
  "stock": 75,
  "isFeatured": true
}
```
5. Click **Send**

#### Expected Response (200 OK)
```json
{
  "success": true,
  "data": {
    "_id": "645a1c2b3d4e5f6g7h8i9j0k",
    "name": "Summer T-Shirt",
    "price": 24.99,
    "stock": 75,
    "isFeatured": true,
    "updatedAt": "2024-04-01T10:35:00.000Z"
  }
}
```

---

### 5. DELETE Product

#### cURL
```bash
curl -X DELETE http://localhost:5000/api/clothes/645a1c2b3d4e5f6g7h8i9j0k
```

#### Postman
1. Method: **DELETE**
2. URL: `http://localhost:5000/api/clothes/645a1c2b3d4e5f6g7h8i9j0k`
3. Click **Send**

#### Expected Response (200 OK)
```json
{
  "success": true,
  "message": "Product deleted successfully"
}
```

---

## 📦 INVENTORY Testing

### CREATE Inventory Item

#### cURL
```bash
curl -X POST http://localhost:5000/api/inventory \
  -H "Content-Type: application/json" \
  -d '{
    "productId": "645a1c2b3d4e5f6g7h8i9j0k",
    "sku": "TSHIRT-001-RED-M",
    "size": "M",
    "color": "Red",
    "quantity": 50,
    "reorderLevel": 10,
    "location": "Warehouse A"
  }'
```

#### Postman
1. Method: **POST**
2. URL: `http://localhost:5000/api/inventory`
3. Body → raw → JSON:
```json
{
  "productId": "645a1c2b3d4e5f6g7h8i9j0k",
  "sku": "TSHIRT-001-RED-M",
  "size": "M",
  "color": "Red",
  "quantity": 50,
  "reorderLevel": 10,
  "location": "Warehouse A"
}
```
4. Click **Send**

---

### GET All Inventory
```bash
curl http://localhost:5000/api/inventory
```

---

### GET Inventory by Product ID
```bash
curl http://localhost:5000/api/inventory/product/645a1c2b3d4e5f6g7h8i9j0k
```

---

### UPDATE Inventory
```bash
curl -X PUT http://localhost:5000/api/inventory/:inventoryId \
  -H "Content-Type: application/json" \
  -d '{
    "quantity": 45,
    "location": "Display Shelf"
  }'
```

---

### DELETE Inventory
```bash
curl -X DELETE http://localhost:5000/api/inventory/:inventoryId
```

---

## 👥 USERS Testing

### CREATE User
```bash
curl -X POST http://localhost:5000/api/users \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Doe",
    "email": "john@example.com",
    "password": "SecurePassword123!"
  }'
```

---

### GET All Users
```bash
curl http://localhost:5000/api/users
```

---

### UPDATE User
```bash
curl -X PUT http://localhost:5000/api/users/:userId \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Jane Doe",
    "email": "jane@example.com"
  }'
```

---

## 🛒 ORDERS Testing

### CREATE Order
```bash
curl -X POST http://localhost:5000/api/orders \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "645a1c2b3d4e5f6g7h8i9j0k",
    "items": [
      {
        "productId": "645a1c2b3d4e5f6g7h8i9j0l",
        "quantity": 2,
        "price": 24.99
      }
    ],
    "totalAmount": 49.98,
    "shippingAddress": "123 Main St, City, State",
    "status": "pending"
  }'
```

---

### GET All Orders
```bash
curl http://localhost:5000/api/orders
```

---

### UPDATE Order Status
```bash
curl -X PUT http://localhost:5000/api/orders/:orderId \
  -H "Content-Type: application/json" \
  -d '{
    "status": "shipped",
    "trackingNumber": "TRACK123456"
  }'
```

---

## ⭐ REVIEWS Testing

### CREATE Review
```bash
curl -X POST http://localhost:5000/api/reviews \
  -H "Content-Type: application/json" \
  -d '{
    "productId": "645a1c2b3d4e5f6g7h8i9j0k",
    "userId": "645a1c2b3d4e5f6g7h8i9j0l",
    "rating": 5,
    "title": "Excellent Quality!",
    "comment": "Best purchase ever. Highly recommended.",
    "verified": true
  }'
```

---

### GET Reviews for Product
```bash
curl "http://localhost:5000/api/reviews?productId=645a1c2b3d4e5f6g7h8i9j0k"
```

---

## 🎉 OFFERS Testing

### CREATE Offer
```bash
curl -X POST http://localhost:5000/api/offers \
  -H "Content-Type: application/json" \
  -d '{
    "title": "Summer Flash Sale",
    "description": "50% off selected items",
    "discount": 50,
    "discountType": "percentage",
    "products": ["645a1c2b3d4e5f6g7h8i9j0k", "645a1c2b3d4e5f6g7h8i9j0l"],
    "startDate": "2024-06-01T00:00:00Z",
    "endDate": "2024-06-30T23:59:59Z",
    "isActive": true
  }'
```

---

## 📊 Using Postman (Step-by-Step)

### Step 1: Download & Install
- Go to [postman.com](https://www.postman.com/downloads/)
- Download and install

### Step 2: Create New Request
- Click **+ New Tab**
- Or: **File** → **New** → **Request**

### Step 3: Configure Request
1. **Select Method** (GET, POST, PUT, DELETE) from dropdown
2. **Enter URL:** `http://localhost:5000/api/clothes`
3. **Add Headers** (if needed):
   - Click **Headers** tab
   - Add: `Content-Type: application/json`
4. **Add Body** (for POST/PUT):
   - Click **Body** tab
   - Select **raw**
   - Select **JSON** from dropdown
   - Paste your JSON

### Step 4: Send Request
- Click blue **Send** button
- View response below

### Step 5: Save Request
- Click **Save** button
- Name your request
- Select/create a collection
- Click **Save**

---

## 🎥 Using Postman Collections

### Import Pre-made Collection
1. Create a file `SWAG_Clothing.postman_collection.json`:
```json
{
  "info": {
    "name": "SWAG Clothing API",
    "schema": "https://schema.getpostman.com/json/collection/v2.1.0/collection.json"
  },
  "item": [
    {
      "name": "Get All Products",
      "request": {
        "method": "GET",
        "url": "http://localhost:5000/api/clothes"
      }
    },
    {
      "name": "Create Product",
      "request": {
        "method": "POST",
        "url": "http://localhost:5000/api/clothes",
        "body": {
          "mode": "raw",
          "raw": "{\"name\": \"T-Shirt\", \"price\": 29.99}"
        }
      }
    }
  ]
}
```

2. In Postman:
   - Click **Import**
   - Select this file
   - All requests imported!

---

## 🐛 Debugging Tips

### 1. Check Console Logs
Watch your backend terminal for:
```
✅ GET  /api/clothes 200 45ms
❌ POST /api/clothes 400 12ms
```

### 2. Use Postman Console
- **View** → **Show Postman Console**
- See request details and response headers

### 3. Check MongoDB Compass
- Navigate to `SWAG_CLOTHINGX` → collections
- See if data was actually saved
- Inspect document structure

### 4. Common Errors

**400 Bad Request:**
- Check JSON format (valid syntax?)
- Required fields missing?
- Data types correct?

**404 Not Found:**
- Wrong URL?
- Endpoint doesn't exist?
- Typo in collection name?

**500 Server Error:**
- Check backend console for error message
- Verify MongoDB is connected
- Check field names/types in model

---

## ✨ Pro Tips

1. **Save Responses:** In Postman, click **Save Response** to store examples
2. **Environment Variables:** Create `{{baseUrl}}` variable for easier switching
3. **Tests Tab:** Add automated tests to validate responses
4. **Mock Servers:** Create mock responses before real API is ready
5. **Documentation:** Use Postman's built-in docs for team collaboration

---

**Last Updated:** April 2024
