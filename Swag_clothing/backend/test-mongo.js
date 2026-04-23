require('dotenv').config();
const mongoose = require('mongoose');

const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/swag_clothing';

console.log('\n🔍 Testing MongoDB Connection...');
console.log(`📍 Connection URI: ${mongoUri.substring(0, 60)}...`);

(async () => {
  try {
    console.log('\n⏳ Attempting connection...');
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
      connectTimeoutMS: 10000
    });
    
    console.log('✅ MongoDB Connection SUCCESSFUL!');
    console.log(`📊 Database: ${mongoose.connection.db.databaseName}`);
    console.log(`🌐 Host: ${mongoose.connection.host}`);
    console.log(`🔌 Port: ${mongoose.connection.port}`);
    console.log(`✔️ Ready State: ${mongoose.connection.readyState === 1 ? 'CONNECTED' : 'DISCONNECTED'}`);
    
    process.exit(0);
  } catch (error) {
    console.error('\n❌ MongoDB Connection FAILED!');
    console.error(`\n📌 Error: ${error.message}`);
    console.error(`\n🔧 Troubleshooting Tips:`);
    console.error('1. Check your MongoDB Atlas IP whitelist');
    console.error('2. Verify your internet connection');
    console.error('3. Ensure credentials in .env are correct');
    console.error('4. Check if MongoDB Atlas cluster is running');
    process.exit(1);
  }
})();
