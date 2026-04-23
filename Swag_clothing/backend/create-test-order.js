const mongoose = require("mongoose");
const Order = require("./models/Order");
require("dotenv").config();

async function createTestOrder() {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGODB_URI || "mongodb://localhost:27017/swag_clothing");
    console.log("✅ Connected to MongoDB");

    // Get a test user ID - you'll need to update this with an actual user from your DB
    // For now, we'll create an order with a sample user ID
    const testUserId = new mongoose.Types.ObjectId(); // Generate a new ID
    
    // Create test order with current timestamp
    const testOrder = new Order({
      orderId: `TEST-${Date.now()}`,
      userId: testUserId,
      customerName: "Test Customer",
      customerEmail: "test@example.com",
      customerPhone: "+94771234567",
      shippingAddress: "Test Address, Colombo, Sri Lanka",
      items: [
        {
          productId: new mongoose.Types.ObjectId(),
          productName: "Modern Black Tee",
          image: "https://via.placeholder.com/300",
          quantity: 1,
          size: "M",
          color: "Black",
          price: 3200,
        },
      ],
      totalAmount: 3200,
      paymentMethod: "COD",
      paymentStatus: "Pending",
      orderStatus: "Pending", // Important: Must be Pending or Confirmed
      trackingStatus: "Placed",
      createdAt: new Date(), // Current time = within 3 hours
    });

    const saved = await testOrder.save();
    console.log("✅ Test order created successfully!");
    console.log("📦 Order Details:");
    console.log(`   Order ID: ${saved.orderId}`);
    console.log(`   User ID: ${saved.userId}`);
    console.log(`   Status: ${saved.orderStatus}`);
    console.log(`   Amount: LKR ${saved.totalAmount}`);
    console.log(`   Created: ${saved.createdAt}`);
    console.log("\n💡 Now log in with a user that has this userId to see the cancel button!");
    console.log("⚠️  Make sure the user account is linked to this test order.");

    process.exit(0);
  } catch (error) {
    console.error("❌ Error:", error.message);
    process.exit(1);
  }
}

createTestOrder();
