const Inventory = require('../models/Inventory');

// GET all inventory items
exports.getAllInventory = async (req, res) => {
  try {
    console.log('Fetching all inventory items');

    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;

    // Optional filters
    const filter = {};
    if (req.query.productId) filter.productId = req.query.productId;
    if (req.query.size) filter.size = req.query.size;
    if (req.query.color) filter.color = req.query.color;
    if (req.query.isLowStock === 'true') filter.isLowStock = true;
    if (req.query.isOutOfStock === 'true') filter.isOutOfStock = true;

    const inventoryItems = await Inventory.find(filter)
      .populate('productId', 'name category price')
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });

    const total = await Inventory.countDocuments(filter);

    console.log(`Successfully fetched ${inventoryItems.length} inventory items (Page ${page}, Total: ${total})`);

    res.status(200).json({
      success: true,
      data: inventoryItems,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: limit,
      },
    });
  } catch (error) {
    console.error('Error fetching inventory items:', error.message);
    res.status(500).json({
      success: false,
      message: 'Error fetching inventory items',
      error: error.message,
    });
  }
};

// GET inventory by ID
exports.getInventoryById = async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`Fetching inventory item with ID: ${id}`);

    const inventoryItem = await Inventory.findById(id).populate('productId', 'name category price');

    if (!inventoryItem) {
      console.warn(`Inventory item with ID ${id} not found`);
      return res.status(404).json({
        success: false,
        message: 'Inventory item not found',
      });
    }

    console.log(`Successfully fetched inventory item with ID: ${id}`);

    res.status(200).json({
      success: true,
      data: inventoryItem,
    });
  } catch (error) {
    console.error('Error fetching inventory item:', error.message);
    res.status(500).json({
      success: false,
      message: 'Error fetching inventory item',
      error: error.message,
    });
  }
};

// GET inventory by Product ID
exports.getInventoryByProductId = async (req, res) => {
  try {
    const { productId } = req.params;
    console.log(`Fetching inventory items for product ID: ${productId}`);

    const inventoryItems = await Inventory.find({ productId })
      .populate('productId', 'name category price')
      .sort({ size: 1, color: 1 });

    if (inventoryItems.length === 0) {
      console.warn(`No inventory items found for product ID: ${productId}`);
      return res.status(404).json({
        success: false,
        message: 'No inventory items found for this product',
      });
    }

    console.log(`Successfully fetched ${inventoryItems.length} inventory items for product ID: ${productId}`);

    res.status(200).json({
      success: true,
      data: inventoryItems,
    });
  } catch (error) {
    console.error('Error fetching inventory by product ID:', error.message);
    res.status(500).json({
      success: false,
      message: 'Error fetching inventory by product ID',
      error: error.message,
    });
  }
};

// POST create inventory
exports.createInventory = async (req, res) => {
  try {
    const { productId, sku, size, color, quantity, reorderLevel, location, notes } = req.body;

    console.log(`Creating new inventory item with SKU: ${sku}`);

    // Validate required fields
    if (!productId || !sku || !size || !color || quantity === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: productId, sku, size, color, quantity',
      });
    }

    // Check if SKU already exists
    const existingSku = await Inventory.findOne({ sku: sku.toUpperCase() });
    if (existingSku) {
      console.warn(`SKU ${sku} already exists`);
      return res.status(409).json({
        success: false,
        message: 'SKU already exists',
      });
    }

    const newInventory = new Inventory({
      productId,
      sku,
      size,
      color,
      quantity,
      reorderLevel: reorderLevel || 10,
      location,
      notes,
      lastRestockedAt: new Date(),
    });

    const savedInventory = await newInventory.save();
    const populatedInventory = await Inventory.findById(savedInventory._id).populate(
      'productId',
      'name category price'
    );

    console.log(`Successfully created inventory item with ID: ${savedInventory._id}`);

    res.status(201).json({
      success: true,
      message: 'Inventory item created successfully',
      data: populatedInventory,
    });
  } catch (error) {
    console.error('Error creating inventory item:', error.message);

    // Handle MongoDB validation errors
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((err) => err.message);
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: messages,
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error creating inventory item',
      error: error.message,
    });
  }
};

// PUT update inventory
exports.updateInventory = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    console.log(`Updating inventory item with ID: ${id}`);

    // Don't allow updating productId or sku directly
    if (updateData.productId || updateData.sku) {
      return res.status(400).json({
        success: false,
        message: 'Cannot update productId or sku',
      });
    }

    // If updating quantity, set lastRestockedAt
    if (updateData.quantity !== undefined) {
      updateData.lastRestockedAt = new Date();
    }

    const updatedInventory = await Inventory.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    }).populate('productId', 'name category price');

    if (!updatedInventory) {
      console.warn(`Inventory item with ID ${id} not found`);
      return res.status(404).json({
        success: false,
        message: 'Inventory item not found',
      });
    }

    console.log(`Successfully updated inventory item with ID: ${id}`);

    res.status(200).json({
      success: true,
      message: 'Inventory item updated successfully',
      data: updatedInventory,
    });
  } catch (error) {
    console.error('Error updating inventory item:', error.message);

    // Handle MongoDB validation errors
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((err) => err.message);
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: messages,
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error updating inventory item',
      error: error.message,
    });
  }
};

// DELETE inventory
exports.deleteInventory = async (req, res) => {
  try {
    const { id } = req.params;

    console.log(`Deleting inventory item with ID: ${id}`);

    const deletedInventory = await Inventory.findByIdAndDelete(id);

    if (!deletedInventory) {
      console.warn(`Inventory item with ID ${id} not found`);
      return res.status(404).json({
        success: false,
        message: 'Inventory item not found',
      });
    }

    console.log(`Successfully deleted inventory item with ID: ${id}`);

    res.status(200).json({
      success: true,
      message: 'Inventory item deleted successfully',
      data: deletedInventory,
    });
  } catch (error) {
    console.error('Error deleting inventory item:', error.message);
    res.status(500).json({
      success: false,
      message: 'Error deleting inventory item',
      error: error.message,
    });
  }
};
