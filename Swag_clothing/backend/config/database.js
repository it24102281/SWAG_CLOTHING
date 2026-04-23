const mongoose = require('mongoose');

const connectDB = async () => {
  try {
    // Optimize MongoDB connection with better settings for Local MongoDB (Compass)
    const mongoURI = process.env.MONGO_URI || 'mongodb://localhost:27017/SWAG_CLOTHINGX';

    console.log('\n🔄 Attempting to connect to MongoDB Compass...');
    console.log(`📍 Connection: ${mongoURI}\n`);

    const conn = await mongoose.connect(mongoURI, {

      // Connection Timeouts - optimized for local MongoDB
      serverSelectionTimeoutMS: 5000, // 5 second timeout for local server
      socketTimeoutMS: 45000, // 45 second timeout for socket ops
      connectTimeoutMS: 5000, // 5 second connection timeout

      // Connection Pool Optimization
      maxPoolSize: 10, // Pool size for local MongoDB
      minPoolSize: 2, // Min pool size
      maxIdleTimeMS: 30000, // Connection stays alive for 30 seconds

      // Write Settings
      retryWrites: true,

      // Read Settings
      readPreference: 'primary',
      retryReads: true,

      // Connection string options
      appName: 'swag_clothing',
    });

    console.log('\n✅ ═══════════════════════════════════════════');
    console.log('   🗄️  MongoDB Connected Successfully!');
    console.log(`   📊 Database: ${conn.connection.db.databaseName}`);
    console.log(`   🌐 Host: ${conn.connection.host}:${conn.connection.port}`);
    console.log('═══════════════════════════════════════════\n');

    // List all collections
    setTimeout(async () => {
      try {
        const collections = await conn.connection.db.listCollections().toArray();
        const collNames = collections.map(c => c.name).join(', ') || 'None yet (will be created on first insert)';
        console.log(`📦 Collections: ${collNames}\n`);
      } catch (err) {
        // Ignore collection listing errors
      }
    }, 500);

  } catch (err) {
    console.error('\n❌ ═══════════════════════════════════════════');
    console.error('   MongoDB Connection Failed!');
    console.error(`   Error: ${err.message}`);
    console.error('═══════════════════════════════════════════\n');

    console.log('🔍 Troubleshooting:');
    console.log('   1. Start MongoDB: Check MongoDB Compass or run: mongod');
    console.log('   2. Verify connection string in .env file');
    console.log('   3. Check firewall settings allowing localhost:27017');
    console.log('   4. Restart the application\n');

    // Continue running in development mode
    if (process.env.NODE_ENV !== 'development') {
      process.exit(1);
    }
  }
};

// Connection event handlers for monitoring and debugging
mongoose.connection.on('connected', () => {
  console.log('📍 MongoDB connection established');
});

mongoose.connection.on('disconnected', () => {
  console.warn('⚠️ MongoDB disconnected - attempting to reconnect...');
});

mongoose.connection.on('error', (err) => {
  console.error('❌ MongoDB connection error:', err.message);
});

mongoose.connection.on('reconnected', () => {
  console.log('🔄 MongoDB reconnected');
});

// Enable query logging for slow queries
if (process.env.NODE_ENV === 'development') {
  // Log queries taking longer than 100ms
  mongoose.set('debug', (coll, method, query, doc, options) => {
    console.log(`📊 [${method.toUpperCase()}] ${coll}: ${JSON.stringify(query).substring(0, 100)}`);
  });
}

module.exports = connectDB;
