require("dotenv").config();
const mongoose = require("mongoose");
const Cloth = require("../models/Cloth");
const Inventory = require("../models/Inventory");

const DUMMY_REGEX = /\b(dummy|test|sample|placeholder)\b/i;

const buildDummyProductQuery = () => ({
  $or: [
    { name: { $regex: DUMMY_REGEX } },
    { subtitle: { $regex: DUMMY_REGEX } },
    { description: { $regex: DUMMY_REGEX } },
    { category: { $regex: DUMMY_REGEX } },
    { brand: { $regex: DUMMY_REGEX } },
    { productId: { $regex: DUMMY_REGEX } },
    { categories: { $elemMatch: { $regex: DUMMY_REGEX } } },
  ],
});

const buildDummyInventoryQuery = (dummyProductIds) => {
  const orConditions = [
    { sku: { $regex: DUMMY_REGEX } },
    { color: { $regex: DUMMY_REGEX } },
    { location: { $regex: DUMMY_REGEX } },
    { notes: { $regex: DUMMY_REGEX } },
  ];

  if (dummyProductIds.length > 0) {
    orConditions.push({ productId: { $in: dummyProductIds } });
  }

  return { $or: orConditions };
};

async function cleanupDummyData() {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error("MONGO_URI is missing in .env");
  }

  await mongoose.connect(mongoUri);
  console.log("Connected to MongoDB");

  const dummyProductQuery = buildDummyProductQuery();
  const dummyProducts = await Cloth.find(dummyProductQuery).select("_id name productId").lean();
  const dummyProductIds = dummyProducts.map((p) => p._id);

  console.log(`Dummy products matched: ${dummyProducts.length}`);
  if (dummyProducts.length > 0) {
    dummyProducts.slice(0, 10).forEach((p) => {
      console.log(` - ${p.name || "(no name)"} (${p.productId || p._id})`);
    });
    if (dummyProducts.length > 10) {
      console.log(` ...and ${dummyProducts.length - 10} more`);
    }
  }

  const dummyInventoryQuery = buildDummyInventoryQuery(dummyProductIds);
  const inventoryCount = await Inventory.countDocuments(dummyInventoryQuery);
  console.log(`Dummy inventory items matched: ${inventoryCount}`);

  // Orphan inventory means product no longer exists, so treat it as stale/dummy seed data.
  const allProductIds = await Cloth.distinct("_id");
  const orphanInventoryQuery = { productId: { $nin: allProductIds } };
  const orphanInventoryCount = await Inventory.countDocuments(orphanInventoryQuery);
  console.log(`Orphan inventory items matched: ${orphanInventoryCount}`);

  const deleteProductsResult = await Cloth.deleteMany(dummyProductQuery);
  const deleteInventoryResult = await Inventory.deleteMany(dummyInventoryQuery);
  const deleteOrphanInventoryResult = await Inventory.deleteMany(orphanInventoryQuery);

  console.log(`Deleted products: ${deleteProductsResult.deletedCount}`);
  console.log(`Deleted inventory items: ${deleteInventoryResult.deletedCount}`);
  console.log(`Deleted orphan inventory items: ${deleteOrphanInventoryResult.deletedCount}`);

  const collectionInfos = await mongoose.connection.db.listCollections().toArray();
  const dummyCollections = collectionInfos
    .map((c) => c.name)
    .filter((name) => /dummy/i.test(name));

  let droppedCollections = 0;
  for (const collectionName of dummyCollections) {
    await mongoose.connection.db.collection(collectionName).drop();
    droppedCollections += 1;
    console.log(`Dropped collection: ${collectionName}`);
  }

  if (droppedCollections === 0) {
    console.log("No collection names containing 'dummy' were found.");
  }

  console.log("Dummy data cleanup completed.");
}

cleanupDummyData()
  .catch((error) => {
    console.error("Cleanup failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
    console.log("Disconnected from MongoDB");
  });
