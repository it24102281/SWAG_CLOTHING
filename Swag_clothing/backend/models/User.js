const mongoose = require('mongoose');

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
}, { timestamps: true });

// ===== DATABASE INDEXES =====
// Note: email has unique: true which already creates an index, so we don't duplicate it here
// Only add indexes for non-unique fields
userSchema.index({ createdAt: -1 }); // For sorting by newest users

module.exports = mongoose.model('User', userSchema);
