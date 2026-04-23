require("dotenv").config();
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");

// Import models
const User = require("./models/User");
const Cloth = require("./models/Cloth");
const Review = require("./models/Review");
const Order = require("./models/Order");
const { FinanceEntry } = require("./models/FinanceEntry");

const connectDB = async () => {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("✅ MongoDB Connected");
  } catch (err) {
    console.error("❌ MongoDB Error:", err.message);
    process.exit(1);
  }
};

const seedDatabase = async () => {
  try {
    // Clear existing data
    await User.deleteMany({});
    await Cloth.deleteMany({});
    await Review.deleteMany({});
    await Order.deleteMany({});
    await FinanceEntry.deleteMany({});
    console.log("🧹 Cleared existing data");

    // Create admin user
    const adminPassword = await bcrypt.hash("admin123", 10);
    const admin = await User.create({
      name: "Admin User",
      email: "admin@swag.com",
      password: adminPassword,
    });
    console.log("✅ Created admin user");

    // Create customer users
    const users = await User.insertMany([
      {
        name: "John Doe",
        email: "john@example.com",
        password: await bcrypt.hash("password123", 10),
      },
      {
        name: "Jane Smith",
        email: "jane@example.com",
        password: await bcrypt.hash("password123", 10),
      },
      {
        name: "Mike Johnson",
        email: "mike@example.com",
        password: await bcrypt.hash("password123", 10),
      },
      {
        name: "Sarah Davis",
        email: "sarah@example.com",
        password: await bcrypt.hash("password123", 10),
      },
      {
        name: "Alex Brown",
        email: "alex@example.com",
        password: await bcrypt.hash("password123", 10),
      },
    ]);
    console.log("✅ Created 5 customer users");

    // Create products
    const products = await Cloth.insertMany([
      {
        name: "Classic Black T-Shirt",
        description:
          "Premium quality black cotton t-shirt perfect for everyday wear",
        price: 1990,
        productId: "SWAG-00001",
        image: "https://via.placeholder.com/300?text=Black+T-Shirt",
        sizes: ["S", "M", "L", "XL", "XXL"],
        quantity: 50,
        discount: 15,
      },
      {
        name: "Navy Blue Hoodie",
        description: "Comfortable and warm hoodie for casual outings",
        price: 3890,
        productId: "SWAG-00002",
        image: "https://via.placeholder.com/300?text=Navy+Hoodie",
        sizes: ["S", "M", "L", "XL"],
        quantity: 35,
        discount: 25,
      },
      {
        name: "White Running Shoes",
        description:
          "Lightweight and breathable running shoes with great cushioning",
        price: 6990,
        productId: "SWAG-00003",
        image: "https://via.placeholder.com/300?text=Running+Shoes",
        sizes: ["6", "7", "8", "9", "10", "11", "12"],
        quantity: 40,
        discount: 20,
      },
      {
        name: "Denim Jeans",
        description: "Classic blue denim jeans with perfect fit",
        price: 4990,
        productId: "SWAG-00004",
        image: "https://via.placeholder.com/300?text=Denim+Jeans",
        sizes: ["28", "30", "32", "34", "36", "38"],
        quantity: 25,
        discount: 10,
      },
      {
        name: "Red Polo Shirt",
        description:
          "Elegant red polo shirt suitable for both casual and formal occasions",
        price: 2990,
        productId: "SWAG-00005",
        image: "https://via.placeholder.com/300?text=Red+Polo",
        sizes: ["S", "M", "L", "XL"],
        quantity: 45,
        discount: 30,
      },
      {
        name: "Black Leather Belt",
        description: "Premium quality black leather belt with metal buckle",
        price: 2490,
        productId: "SWAG-00006",
        image: "https://via.placeholder.com/300?text=Leather+Belt",
        sizes: ["One Size"],
        quantity: 60,
        discount: 0,
      },
      {
        name: "Gray Sweatpants",
        description: "Comfortable and stylish gray sweatpants for relaxation",
        price: 3490,
        productId: "SWAG-00007",
        image: "https://via.placeholder.com/300?text=Sweatpants",
        sizes: ["S", "M", "L", "XL"],
        quantity: 30,
        discount: 18,
      },
      {
        name: "Sport Socks Pack",
        description: "Pack of 6 high-quality sports socks",
        price: 1290,
        productId: "SWAG-00008",
        image: "https://via.placeholder.com/300?text=Socks+Pack",
        sizes: ["One Size"],
        quantity: 100,
        discount: 12,
      },
    ]);
    console.log("✅ Created 8 products");

    // ⚠️ REMOVED: Auto-generated reviews
    // Reviews will now ONLY be created by real customers through the OrderPage
    // This ensures all reviews are authentic and tied to actual purchases
    console.log("📝 Review system: Only real customer reviews are allowed");

    // Create orders
    const orderBlueprints = [
      {
        customerIndex: 0,
        productIndexes: [0, 1],
        paymentMethod: "COD",
        paymentStatus: "Pending",
        orderStatus: "Pending",
        daysAgo: 1,
        deliveryOffsetDays: 5,
        notes: ["Customer requested evening delivery."],
      },
      {
        customerIndex: 1,
        productIndexes: [2],
        paymentMethod: "Online",
        paymentStatus: "Paid",
        orderStatus: "Processing",
        daysAgo: 3,
        deliveryOffsetDays: 2,
        notes: ["Priority packing required."],
      },
      {
        customerIndex: 1,
        productIndexes: [3],
        paymentMethod: "Online",
        paymentStatus: "Paid",
        orderStatus: "Shipped",
        daysAgo: 8,
        deliveryOffsetDays: -1,
        notes: ["Repeat customer order."],
      },
      {
        customerIndex: 2,
        productIndexes: [4, 5],
        paymentMethod: "Card",
        paymentStatus: "Failed",
        orderStatus: "Confirmed",
        daysAgo: 2,
        deliveryOffsetDays: 4,
        notes: ["Payment retry pending."],
      },
      {
        customerIndex: 3,
        productIndexes: [1, 6],
        paymentMethod: "COD",
        paymentStatus: "Pending",
        orderStatus: "Out for Delivery",
        daysAgo: 5,
        deliveryOffsetDays: 1,
        notes: ["High value order, handle carefully."],
      },
      {
        customerIndex: 4,
        productIndexes: [7],
        paymentMethod: "Online",
        paymentStatus: "Refunded",
        orderStatus: "Cancelled",
        daysAgo: 10,
        deliveryOffsetDays: 0,
        notes: ["Refund approved by admin."],
      },
    ];

    const orderStatuses = [
      "Pending",
      "Confirmed",
      "Processing",
      "Shipped",
      "Out for Delivery",
      "Delivered",
      "Cancelled",
    ];
    const orders = orderBlueprints.map((blueprint, index) => {
      const selectedItems = blueprint.productIndexes.map((productIndex) => {
        const product = products[productIndex];
        const quantity = Math.floor(Math.random() * 2) + 1;
        return {
          productId: product._id,
          productName: product.name,
          image: product.image,
          quantity,
          size: Array.isArray(product.sizes) ? product.sizes[0] : "M",
          color: ["Black", "White", "Blue", "Gray"][productIndex % 4],
          price: product.price,
        };
      });

      const totalAmount = selectedItems.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0,
      );
      const createdAt = new Date(
        Date.now() - blueprint.daysAgo * 24 * 60 * 60 * 1000,
      );
      const expectedDeliveryDate = new Date(
        createdAt.getTime() +
          blueprint.deliveryOffsetDays * 24 * 60 * 60 * 1000,
      );
      const orderStatus =
        blueprint.orderStatus || orderStatuses[index % orderStatuses.length];

      return {
        orderId: `ORD-${String(index + 1).padStart(6, "0")}`,
        customerName: users[blueprint.customerIndex].name,
        customerEmail: users[blueprint.customerIndex].email,
        customerPhone: `+1${Math.floor(Math.random() * 9000000000) + 1000000000}`,
        shippingAddress: "123 Main St, City, State 12345",
        items: selectedItems,
        totalAmount,
        paymentMethod: blueprint.paymentMethod,
        paymentStatus: blueprint.paymentStatus,
        orderStatus,
        expectedDeliveryDate,
        deliveredDate:
          orderStatus === "Delivered"
            ? new Date(createdAt.getTime() + 3 * 24 * 60 * 60 * 1000)
            : null,
        isDelayed:
          orderStatus !== "Delivered" &&
          orderStatus !== "Cancelled" &&
          expectedDeliveryDate < new Date(),
        delayDays:
          expectedDeliveryDate < new Date()
            ? Math.ceil(
                (Date.now() - expectedDeliveryDate.getTime()) /
                  (24 * 60 * 60 * 1000),
              )
            : 0,
        priorityTags: [
          totalAmount > 3000 ? "High Value" : null,
          blueprint.paymentMethod === "COD" ? "COD" : null,
          blueprint.customerIndex === 1 ? "Repeat Customer" : null,
          expectedDeliveryDate < new Date() ? "Delayed" : null,
        ].filter(Boolean),
        orderHealthScore:
          blueprint.paymentStatus === "Failed"
            ? "Critical"
            : blueprint.paymentStatus === "Pending"
              ? "Attention Needed"
              : "Healthy",
        statusHistory: [
          {
            oldStatus: "None",
            newStatus: orderStatus,
            changedBy: "seed",
            changedAt: createdAt,
          },
        ],
        adminNotes: blueprint.notes.map((note) => ({
          note,
          addedBy: "seed",
          addedAt: createdAt,
        })),
        customerSummary: {
          totalOrders: blueprint.customerIndex === 1 ? 2 : 1,
          totalSpent: totalAmount,
        },
        invoiceNumber: `INV-${createdAt.toISOString().slice(0, 10).replace(/-/g, "")}-${String(index + 1).padStart(4, "0")}`,
        createdAt,
        updatedAt: createdAt,
      };
    });

    await Order.insertMany(orders);
    console.log(`✅ Created ${orders.length} orders`);

    // Create finance entries
    const financeEntries = [];
    for (let i = 0; i < 20; i++) {
      const amount = Math.floor(Math.random() * 500) + 50;
      financeEntries.push({
        type: i % 3 === 0 ? "Expense" : "Income",
        amount: amount,
        description: [
          "Product sale",
          "Refund",
          "Shipping cost",
          "Marketing expense",
          "Employee salary",
        ][Math.floor(Math.random() * 5)],
        category: ["Sales", "Expense", "Refund", "PettyCash", "Other"][
          Math.floor(Math.random() * 5)
        ],
        date: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000),
      });
    }
    await FinanceEntry.insertMany(financeEntries);
    console.log(`✅ Created ${financeEntries.length} finance entries`);

    console.log("\n✅ Database seeded successfully!");
    console.log("\n📋 Summary:");
    console.log(`   - Users: ${users.length + 1} (including admin)`);
    console.log(`   - Products: ${products.length}`);
    console.log(`   - Orders: ${orders.length}`);
    console.log(`   - Finance Entries: ${financeEntries.length}`);
    console.log("\n🔑 Login Credentials:");
    console.log("   Admin: admin@swag.com / admin123");
    console.log(`   Customer Examples:`);
    console.log("   - john@example.com / password123");
    console.log("   - jane@example.com / password123");

    process.exit(0);
  } catch (err) {
    console.error("❌ Error seeding database:", err);
    process.exit(1);
  }
};

// Run seed
connectDB().then(() => seedDatabase());
