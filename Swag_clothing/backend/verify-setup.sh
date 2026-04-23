#!/bin/bash
# SWAG Clothing Backend - Setup Verification Script
# Run this script to verify your backend is ready to run

echo "════════════════════════════════════════════════════════════"
echo "  🚀 SWAG Clothing Backend - Setup Verification"
echo "════════════════════════════════════════════════════════════"
echo ""

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Counter for passed tests
TESTS_PASSED=0
TESTS_TOTAL=0

# Function to check command exists
check_command() {
  if command -v "$1" &> /dev/null; then
    echo -e "${GREEN}✅${NC} $2 installed"
    ((TESTS_PASSED++))
  else
    echo -e "${RED}❌${NC} $2 NOT installed - [Install from $3]"
  fi
  ((TESTS_TOTAL++))
}

# Function to check file exists
check_file() {
  if [ -f "$1" ]; then
    echo -e "${GREEN}✅${NC} $2 exists"
    ((TESTS_PASSED++))
  else
    echo -e "${RED}❌${NC} $2 MISSING at $1"
  fi
  ((TESTS_TOTAL++))
}

# Function to check directory exists
check_dir() {
  if [ -d "$1" ]; then
    echo -e "${GREEN}✅${NC} $2 directory found"
    ((TESTS_PASSED++))
  else
    echo -e "${RED}❌${NC} $2 directory NOT found at $1"
  fi
  ((TESTS_TOTAL++))
}

echo "📋 Checking Prerequisites..."
echo "─────────────────────────────────────────────────────────"
check_command "node" "Node.js" "https://nodejs.org/"
check_command "npm" "npm" "https://nodejs.org/"
check_command "mongod" "MongoDB Server" "https://www.mongodb.com/try/download/community"
echo ""

echo "📁 Checking Project Files..."
echo "─────────────────────────────────────────────────────────"
check_file ".env" ".env file"
check_file "package.json" "package.json"
check_file "server.js" "server.js"
check_dir "config" "config"
check_dir "models" "models"
check_dir "controllers" "controllers"
check_dir "routes" "routes"
check_dir "node_modules" "node_modules"
echo ""

echo "🗂️  Checking Models..."
echo "─────────────────────────────────────────────────────────"
check_file "models/Cloth.js" "Cloth (Product) model"
check_file "models/User.js" "User model"
check_file "models/Order.js" "Order model"
check_file "models/Inventory.js" "Inventory model"
check_file "models/Review.js" "Review model"
check_file "models/Offer.js" "Offer model"
check_file "models/Category.js" "Category model"
echo ""

echo "🛣️  Checking Routes..."
echo "─────────────────────────────────────────────────────────"
check_file "routes/clothes.js" "Clothes/Products routes"
check_file "routes/inventory.js" "Inventory routes"
check_file "routes/users.js" "User routes"
check_file "routes/orders.js" "Orders routes"
check_file "routes/reviews.js" "Reviews routes"
echo ""

echo "💾 Checking Configuration Files..."
echo "─────────────────────────────────────────────────────────"
check_file "config/database.js" "Database config"
check_file "config/constants.js" "Constants config"
check_file "config/envConfig.js" "Environment config"
echo ""

# Check Node version
echo "🔍 Checking Node.js Version..."
echo "─────────────────────────────────────────────────────────"
NODE_VERSION=$(node --version)
NPM_VERSION=$(npm --version)
echo -e "${GREEN}✅${NC} Node.js version: $NODE_VERSION"
echo -e "${GREEN}✅${NC} npm version: $NPM_VERSION"
echo ""

# Check if MongoDB is running
echo "🗄️  Checking MongoDB Connection..."
echo "─────────────────────────────────────────────────────────"
if command -v mongod &> /dev/null; then
  # Try to connect to MongoDB (with timeout)
  if timeout 5 mongo --eval "db.version()" > /dev/null 2>&1 || \
     timeout 5 mongod --version > /dev/null 2>&1; then
    echo -e "${YELLOW}⚠️ ${NC} MongoDB server status: Run 'mongod' to start"
    echo -e "${YELLOW}   ${NC} Or open MongoDB Compass"
  else
    echo -e "${YELLOW}⚠️ ${NC} MongoDB server status: Appears to not be running"
  fi
else
  echo -e "${RED}❌${NC} MongoDB NOT installed"
fi
echo ""

# Summary
echo "════════════════════════════════════════════════════════════"
echo "  📊 Verification Results"
echo "════════════════════════════════════════════════════════════"
echo -e "Tests Passed: ${GREEN}$TESTS_PASSED${NC} / $TESTS_TOTAL"
echo ""

if [ $TESTS_PASSED -eq $TESTS_TOTAL ]; then
  echo -e "${GREEN}✅ All checks passed!${NC}"
  echo ""
  echo "🚀 You're ready to start the backend!"
  echo ""
  echo "Next steps:"
  echo "  1. Start MongoDB: mongod (or open MongoDB Compass)"
  echo "  2. Start Backend: npm run dev"
  echo "  3. Test API: curl http://localhost:5001"
  echo ""
elsif [ $TESTS_PASSED -gt $((TESTS_TOTAL / 2)) ]; then
  echo -e "${YELLOW}⚠️ Some items need attention${NC}"
  echo ""
  echo "Fix the failed items above, then run this script again"
  echo ""
else
  echo -e "${RED}❌ Multiple items need attention${NC}"
  echo ""
  echo "Please fix the issues above before starting the backend"
  echo ""
fi

echo "════════════════════════════════════════════════════════════"
echo ""
echo "📚 Documentation:"
echo "  - SETUP_CHECKLIST.md : Detailed setup guide"
echo "  - API_REFERENCE.md   : API documentation"
echo "  - TESTING.md         : How to test APIs"
echo ""
echo "════════════════════════════════════════════════════════════"
