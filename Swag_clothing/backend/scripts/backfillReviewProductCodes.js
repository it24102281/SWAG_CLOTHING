require('dotenv').config();
const mongoose = require('mongoose');
const Review = require('../models/Review');
const Cloth = require('../models/Cloth');

async function run() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log('Connected to MongoDB');

    const reviews = await Review.find({}).populate('productId', '_id productId name').lean();
    let updatedCount = 0;

    for (const review of reviews) {
      const product = review.productId && typeof review.productId === 'object' ? review.productId : null;
      if (!product) {
        continue;
      }

      const update = {};
      if (!review.productCode && product.productId) {
        update.productCode = product.productId;
      }
      if (!review.productName && product.name) {
        update.productName = product.name;
      }

      if (Object.keys(update).length > 0) {
        await Review.findByIdAndUpdate(review._id, update);
        updatedCount += 1;
      }
    }

    console.log(`Updated ${updatedCount} review documents.`);
  } catch (error) {
    console.error('Backfill failed:', error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

run();
