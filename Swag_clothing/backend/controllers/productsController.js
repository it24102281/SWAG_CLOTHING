const Cloth = require('../models/Cloth');

const normalizeProduct = (cloth) => {
  if (!cloth) {
    return cloth;
  }

  const plain = typeof cloth.toObject === 'function' ? cloth.toObject() : cloth;
  const images = [];

  if (plain.image) {
    images.push({ url: plain.image, alt: plain.name || 'Product image' });
  }

  if (Array.isArray(plain.images)) {
    plain.images.forEach((entry) => {
      if (!entry) return;
      if (typeof entry === 'string') {
        images.push({ url: entry, alt: plain.name || 'Product image' });
        return;
      }
      if (entry.url) {
        images.push({ url: entry.url, alt: entry.alt || plain.name || 'Product image' });
      }
    });
  }

  const normalizedImages = Array.from(new Map(images.filter((entry) => entry.url).map((entry) => [entry.url, entry])).values());

  return {
    ...plain,
    image: normalizedImages[0]?.url || plain.image || '',
    images: normalizedImages,
    colors: Array.isArray(plain.colors) ? plain.colors.filter(Boolean) : [],
    sizeGuide: Array.isArray(plain.sizeGuide) ? plain.sizeGuide : [],
    details: Array.isArray(plain.details) ? plain.details.filter(Boolean) : [],
    fabricCare: Array.isArray(plain.fabricCare) ? plain.fabricCare.filter(Boolean) : [],
    shippingReturns: Array.isArray(plain.shippingReturns) ? plain.shippingReturns.filter(Boolean) : [],
    sizes: Array.isArray(plain.sizes) ? plain.sizes.filter(Boolean) : [],
    ratingAverage: Number(plain.ratingAverage || 0),
    reviewCount: Number(plain.reviewCount || 0),
    isActive: plain.isActive !== false,
    quantity: plain.quantity ?? plain.stock ?? 0,
    stock: plain.stock ?? plain.quantity ?? 0,
  };
};

// GET all products with pagination and search
exports.getAllProducts = async (req, res) => {
  try {
    console.log('Fetching all products');

    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 10;
    const skip = (page - 1) * limit;
    const search = req.query.search || '';

    // Build filter object
    const filter = {};
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { category: { $regex: search, $options: 'i' } },
      ];
    }

    // Optional filters
    if (req.query.category) {
      filter.category = req.query.category;
    }
    if (req.query.minPrice || req.query.maxPrice) {
      filter.price = {};
      if (req.query.minPrice) {
        filter.price.$gte = parseFloat(req.query.minPrice);
      }
      if (req.query.maxPrice) {
        filter.price.$lte = parseFloat(req.query.maxPrice);
      }
    }

    const products = await Cloth.find(filter)
      .skip(skip)
      .limit(limit)
      .sort({ createdAt: -1 });

    const total = await Cloth.countDocuments(filter);

    console.log(
      `Successfully fetched ${products.length} products (Page ${page}, Total: ${total}, Search: "${search}")`
    );

    res.status(200).json({
      success: true,
      data: products.map(normalizeProduct),
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        itemsPerPage: limit,
      },
    });
  } catch (error) {
    console.error('Error fetching products:', error.message);
    res.status(500).json({
      success: false,
      message: 'Error fetching products',
      error: error.message,
    });
  }
};

// GET product by ID
exports.getProductById = async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`Fetching product with ID: ${id}`);

    const product = await Cloth.findById(id);

    if (!product) {
      console.warn(`Product with ID ${id} not found`);
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    console.log(`Successfully fetched product with ID: ${id}`);

    res.status(200).json({
      success: true,
      data: normalizeProduct(product),
    });
  } catch (error) {
    console.error('Error fetching product:', error.message);

    // Handle invalid MongoDB ID
    if (error.kind === 'ObjectId') {
      return res.status(400).json({
        success: false,
        message: 'Invalid product ID',
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error fetching product',
      error: error.message,
    });
  }
};

// POST create product
exports.createProduct = async (req, res) => {
  try {
    const { name, description, category, price, image, material, care_instructions } = req.body;

    console.log(`Creating new product: ${name}`);

    // Validate required fields
    if (!name || !category || price === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: name, category, price',
      });
    }

    // Validate price
    if (price < 0) {
      return res.status(400).json({
        success: false,
        message: 'Price cannot be negative',
      });
    }

    const newProduct = new Cloth({
      name,
      description,
      category,
      price,
      image,
      material,
      care_instructions,
      subtitle: req.body.subtitle || '',
      images: Array.isArray(req.body.images) ? req.body.images : image ? [{ url: image, alt: name }] : [],
      colors: Array.isArray(req.body.colors) ? req.body.colors : [],
      sizeGuide: Array.isArray(req.body.sizeGuide) ? req.body.sizeGuide : [],
      details: Array.isArray(req.body.details) ? req.body.details : [],
      fabricCare: Array.isArray(req.body.fabricCare) ? req.body.fabricCare : [],
      shippingReturns: Array.isArray(req.body.shippingReturns) ? req.body.shippingReturns : [],
      isActive: req.body.isActive !== undefined ? req.body.isActive : true,
    });

    const savedProduct = await newProduct.save();

    console.log(`Successfully created product with ID: ${savedProduct._id}, Name: ${name}`);

    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      data: normalizeProduct(savedProduct),
    });
  } catch (error) {
    console.error('Error creating product:', error.message);

    // Handle MongoDB validation errors
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((err) => err.message);
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: messages,
      });
    }

    // Handle duplicate key error
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Duplicate field value',
        field: Object.keys(error.keyPattern)[0],
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error creating product',
      error: error.message,
    });
  }
};

// PUT update product
exports.updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    console.log(`Updating product with ID: ${id}`);

    // Validate price if being updated
    if (updateData.price !== undefined && updateData.price < 0) {
      return res.status(400).json({
        success: false,
        message: 'Price cannot be negative',
      });
    }

    const updatedProduct = await Cloth.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    });

    if (!updatedProduct) {
      console.warn(`Product with ID ${id} not found`);
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    console.log(`Successfully updated product with ID: ${id}`);

    res.status(200).json({
      success: true,
      message: 'Product updated successfully',
      data: normalizeProduct(updatedProduct),
    });
  } catch (error) {
    console.error('Error updating product:', error.message);

    // Handle invalid MongoDB ID
    if (error.kind === 'ObjectId') {
      return res.status(400).json({
        success: false,
        message: 'Invalid product ID',
      });
    }

    // Handle MongoDB validation errors
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map((err) => err.message);
      return res.status(400).json({
        success: false,
        message: 'Validation error',
        errors: messages,
      });
    }

    // Handle duplicate key error
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: 'Duplicate field value',
        field: Object.keys(error.keyPattern)[0],
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error updating product',
      error: error.message,
    });
  }
};

// DELETE product
exports.deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;

    console.log(`Deleting product with ID: ${id}`);

    const deletedProduct = await Cloth.findByIdAndDelete(id);

    if (!deletedProduct) {
      console.warn(`Product with ID ${id} not found`);
      return res.status(404).json({
        success: false,
        message: 'Product not found',
      });
    }

    console.log(`Successfully deleted product with ID: ${id}, Name: ${deletedProduct.name}`);

    res.status(200).json({
      success: true,
      message: 'Product deleted successfully',
      data: deletedProduct ? normalizeProduct(deletedProduct) : deletedProduct,
    });
  } catch (error) {
    console.error('Error deleting product:', error.message);

    // Handle invalid MongoDB ID
    if (error.kind === 'ObjectId') {
      return res.status(400).json({
        success: false,
        message: 'Invalid product ID',
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error deleting product',
      error: error.message,
    });
  }
};
