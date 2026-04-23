/**
 * Validation Utility
 * Common validation functions
 */

const validateEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

const validatePassword = (password) => {
  return password && password.length >= 6;
};

const validateRequiredFields = (fields) => {
  return fields.every(field => field !== null && field !== undefined && field !== '');
};

const validateMongoID = (id) => {
  return /^[0-9a-fA-F]{24}$/.test(id);
};

module.exports = {
  validateEmail,
  validatePassword,
  validateRequiredFields,
  validateMongoID
};
