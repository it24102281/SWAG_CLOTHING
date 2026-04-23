# API Quick Reference Guide

## 🌐 Base URL
```
http://localhost:5000/api
```

## 📋 Collections Overview

| Collection | Route | Methods | Description |
|-----------|-------|---------|-------------|
| Products | `/clothes`, `/products` | GET, POST, PUT, DELETE | All clothing items |
| Inventory | `/inventory` | GET, POST, PUT, DELETE | Stock management |
| Users | `/users` | GET, POST, PUT, DELETE | Customers & admins |
| Orders | `/orders` | GET, POST, PUT, DELETE | Customer orders |
| Reviews | `/reviews` | GET, POST, PUT, DELETE | Product reviews |
| Offers | `/offers` | GET, POST, PUT, DELETE | Special offers |
| Categories | `/categories` | GET, POST, PUT, DELETE | Product categories |
| Promos | `/promos` | GET, POST, PUT, DELETE | Promo codes |

---

## 🗂️ PRODUCTS ENDPOINTS

### GET All Products
```
GET /api/clothes?page=1&limit=10&search=shirt&category=T-shirt
```
**Query Parameters:**
- `page` - Page number (default: 1)
- `limit` - Items per page (default: 10)
- `search` - Search by name/description
- `category` - Filter by category
- `minPrice` - Filter by minimum price
- `maxPrice` - Filter by maximum price

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "_id": "645a1c2b3d4e5f6g7h8i9j0k",
      "name": "T-Shirt",
      "price": 29.99,
      "category": "T-shirt",
      "stock": 50,
      "createdAt": "2024-01-15T10:30:00Z"
    }
  ],
  "pagination": {
    "total": 5,
    "currentPage": 1,
    "totalPages": 1
  }
}
```

### GET Product by ID
```
GET /api/clothes/:id
```

### CREATE Product
```
POST /api/clothes
Content-Type: application/json

{
  "name": "Summer T-Shirt",
  "price": 29.99,
  "category": "T-shirt",
  "description": "Cotton blend summer t-shirt",
  "genders": ["Male", "Female", "Unisex"],
  "sizes": ["S", "M", "L", "XL"],
  "stock": 100,
  "image": "base64_image_or_url"
}
```

### UPDATE Product
```
PUT /api/clothes/:id
Content-Type: application/json

{
  "price": 24.99,
  "stock": 75,
  "isFeatured": true
}
```

### DELETE Product
```
DELETE /api/clothes/:id
```

---

## 📦 INVENTORY ENDPOINTS

### GET All Inventory
```
GET /api/inventory?page=1&limit=10
```
**Query Parameters:**
- `page` - Page number
- `limit` - Items per page
- `productId` - Filter by product
- `isLowStock` - Filter by stock status (true/false)
- `isOutOfStock` - Filter by out of stock (true/false)

### GET Inventory by Product ID
```
GET /api/inventory/product/:productId
```

### CREATE Inventory Item
```
POST /api/inventory
Content-Type: application/json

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

### UPDATE Inventory
```
PUT /api/inventory/:id
Content-Type: application/json

{
  "quantity": 45,
  "location": "Display Shelf",
  "notes": "Moved to front display"
}
```

### DELETE Inventory
```
DELETE /api/inventory/:id
```

---

## 👥 USERS ENDPOINTS

### GET All Users
```
GET /api/users?page=1&limit=20
```

### GET User by ID
```
GET /api/users/:id
```

### CREATE User
```
POST /api/users
Content-Type: application/json

{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "securePassword123"
}
```

### UPDATE User
```
PUT /api/users/:id
Content-Type: application/json

{
  "name": "Jane Doe",
  "email": "jane@example.com"
}
```

### DELETE User
```
DELETE /api/users/:id
```

---

## 🛒 ORDERS ENDPOINTS

### GET All Orders
```
GET /api/orders?page=1&limit=20&userId=:userId
```

### GET Order by ID
```
GET /api/orders/:id
```

### CREATE Order
```
POST /api/orders
Content-Type: application/json

{
  "userId": "645a1c2b3d4e5f6g7h8i9j0k",
  "items": [
    {
      "productId": "645a1c2b3d4e5f6g7h8i9j0l",
      "quantity": 2,
      "price": 29.99
    }
  ],
  "totalAmount": 59.98,
  "shippingAddress": "123 Main St, City, State",
  "status": "pending"
}
```

### UPDATE Order
```
PUT /api/orders/:id
Content-Type: application/json

{
  "status": "shipped",
  "trackingNumber": "TRK123456789"
}
```

### DELETE Order
```
DELETE /api/orders/:id
```

---

## ⭐ REVIEWS ENDPOINTS

### GET All Reviews
```
GET /api/reviews?page=1&limit=10&productId=:productId
```

### GET Review by ID
```
GET /api/reviews/:id
```

### CREATE Review
```
POST /api/reviews
Content-Type: application/json

{
  "productId": "645a1c2b3d4e5f6g7h8i9j0k",
  "userId": "645a1c2b3d4e5f6g7h8i9j0l",
  "rating": 5,
  "comment": "Excellent quality! Highly recommended.",
  "title": "Great product"
}
```

### UPDATE Review
```
PUT /api/reviews/:id
Content-Type: application/json

{
  "rating": 4,
  "comment": "Good quality, fast shipping"
}
```

### DELETE Review
```
DELETE /api/reviews/:id
```

---

## 🎉 OFFERS ENDPOINTS

### GET All Offers
```
GET /api/offers?page=1&limit=10
```

### GET Offer by ID
```
GET /api/offers/:id
```

### CREATE Offer
```
POST /api/offers
Content-Type: application/json

{
  "title": "Summer Flash Sale",
  "description": "50% off on selected items",
  "discount": 50,
  "discountType": "percentage",
  "products": ["645a1c2b3d4e5f6g7h8i9j0k", "645a1c2b3d4e5f6g7h8i9j0l"],
  "startDate": "2024-06-01T00:00:00Z",
  "endDate": "2024-06-30T23:59:59Z",
  "isActive": true
}
```

### UPDATE Offer
```
PUT /api/offers/:id
Content-Type: application/json

{
  "discount": 40,
  "isActive": false
}
```

### DELETE Offer
```
DELETE /api/offers/:id
```

---

## 📂 CATEGORIES ENDPOINTS

### GET All Categories
```
GET /api/categories?page=1&limit=20
```

### GET Category by ID
```
GET /api/categories/:id
```

### CREATE Category
```
POST /api/categories
Content-Type: application/json

{
  "name": "T-Shirts",
  "description": "Cotton and casual t-shirts",
  "image": "url_or_base64"
}
```

### UPDATE Category
```
PUT /api/categories/:id
Content-Type: application/json

{
  "name": "Casual T-Shirts",
  "description": "Updated description"
}
```

### DELETE Category
```
DELETE /api/categories/:id
```

---

## 🔐 ERROR RESPONSES

### 400 Bad Request
```json
{
  "success": false,
  "error": "Validation failed",
  "details": "Product name is required"
}
```

### 404 Not Found
```json
{
  "success": false,
  "error": "Product not found"
}
```

### 409 Conflict
```json
{
  "success": false,
  "error": "SKU already exists"
}
```

### 500 Server Error
```json
{
  "success": false,
  "error": "Internal server error"
}
```

---

## 🧪 Testing with curl

### Test MongoDB Connection
```bash
curl http://localhost:5000
```

### Get All Products
```bash
curl http://localhost:5000/api/clothes
```

### Create a Product
```bash
curl -X POST http://localhost:5000/api/clothes \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Polo Shirt",
    "price": 39.99,
    "category": "Shirt",
    "genders": ["Male"],
    "stock": 30
  }'
```

### Update a Product (replace :id with actual ID)
```bash
curl -X PUT http://localhost:5000/api/clothes/:id \
  -H "Content-Type: application/json" \
  -d '{"price": 34.99}'
```

### Delete a Product
```bash
curl -X DELETE http://localhost:5000/api/clothes/:id
```

---

## 🔄 API Response Format

### Success Response
```json
{
  "success": true,
  "data": { ... },
  "message": "Operation successful"
}
```

### Error Response
```json
{
  "success": false,
  "error": "Error message",
  "details": "Detailed error information"
}
```

---

## 📊 Status Codes

| Code | Meaning |
|------|---------|
| 200 | OK - Request succeeded |
| 201 | Created - Resource created |
| 400 | Bad Request - Invalid input |
| 401 | Unauthorized - Authentication required |
| 403 | Forbidden - Access denied |
| 404 | Not Found - Resource not found |
| 409 | Conflict - Resource conflict (e.g., duplicate) |
| 500 | Server Error - Internal error |

---

## 💡 Pro Tips

1. **Pagination:** Always use `page` and `limit` for large datasets
2. **Search:** Use `search` parameter to find products quickly
3. **Filtering:** Use specific parameters to narrow down results
4. **Sorting:** Add `sortBy` and `sortOrder` for custom sorting
5. **Error Handling:** Always check `success` field in response
6. **IDs:** All MongoDB IDs are 24-character hexadecimal strings starting with underscore
7. **Testing:** Use Postman or Insomnia for easier API testing

---

**Last Updated:** April 2024
