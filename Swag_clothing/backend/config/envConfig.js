/**
 * Environment Configuration
 */

require('dotenv').config({ override: true });

module.exports = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: process.env.PORT || 5001,
  MONGO_URI: process.env.MONGO_URI || 'mongodb://localhost:27017/SWAG_CLOTHINGX',
  JWT_SECRET: process.env.JWT_SECRET || 'swag_clothing_secret_key_2024',
  
  // Add other environment variables as needed
};
