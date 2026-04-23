/**
 * Cloth Service
 * Handles clothing-related business logic
 */

const Cloth = require('../models/Cloth');
const BaseService = require('./baseService');

class ClothService extends BaseService {
  /**
   * Get all clothes with filters
   */
  async getAllClothes(filters = {}, limit = 10, page = 1) {
    const skip = (page - 1) * limit;
    const query = this.buildQuery(filters);

    // Use lean() for better performance on list endpoints
    // Don't populate for list endpoints (causes N+1 queries)
    const clothes = await Cloth.find(query)
      .limit(limit)
      .skip(skip)
      .lean() // Returns plain objects, not full Mongoose documents
      .select('name price description image sizes stock category brand productId _id'); // Select only essential fields

    const total = await Cloth.countDocuments(query);

    return {
      clothes,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit)
      }
    };
  }

  /**
   * Get cloth by ID (detail page - can include populates here)
   */
  async getClothById(clothId) {
    if (!this.isValidObjectId(clothId)) {
      throw new Error('Invalid cloth ID');
    }

    // For detail pages, use populate if needed
    const cloth = await Cloth.findById(clothId)
      .lean(); // Use lean() for faster query
    
    if (!cloth) {
      throw new Error('Cloth not found');
    }

    return cloth;
  }

  /**
   * Create new cloth
   */
  async createCloth(clothData) {
    const cloth = new Cloth(clothData);
    return await cloth.save();
  }

  /**
   * Update cloth
   */
  async updateCloth(clothId, updateData) {
    if (!this.isValidObjectId(clothId)) {
      throw new Error('Invalid cloth ID');
    }

    const cloth = await Cloth.findByIdAndUpdate(clothId, updateData, { new: true });
    if (!cloth) {
      throw new Error('Cloth not found');
    }

    return cloth;
  }

  /**
   * Delete cloth
   */
  async deleteCloth(clothId) {
    if (!this.isValidObjectId(clothId)) {
      throw new Error('Invalid cloth ID');
    }

    const cloth = await Cloth.findByIdAndDelete(clothId);
    if (!cloth) {
      throw new Error('Cloth not found');
    }

    return { message: 'Cloth deleted successfully' };
  }

  /**
   * Build query from filters
   */
  buildQuery(filters) {
    const query = {};

    if (filters.category) {
      query.category = filters.category;
    }

    if (filters.minPrice || filters.maxPrice) {
      query.price = {};
      if (filters.minPrice) query.price.$gte = filters.minPrice;
      if (filters.maxPrice) query.price.$lte = filters.maxPrice;
    }

    if (filters.search) {
      query.$text = { $search: filters.search };
    }

    return query;
  }
}

module.exports = new ClothService();
