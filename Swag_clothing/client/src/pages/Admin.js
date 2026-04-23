import React, { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "../context/AuthContext";
import { axiosInstance as axios } from "../context/AuthContext";
import "./Admin.css";
import { useNavigate, useLocation } from "react-router-dom";
import {
  FiHome,
  FiPackage,
  FiShoppingCart,
  FiDollarSign,
  FiCreditCard,
  FiLogOut,
  FiPlus,
  FiEdit,
  FiTrash2,
  FiDownload,
  FiBell,
  FiUser,
  FiSettings,
  FiHelpCircle,
  FiMessageSquare,
  FiTrendingUp,
  FiUsers,
  FiActivity,
  FiBarChart2,
  FiStar,
  FiTag
} from "react-icons/fi";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  AreaChart, Area, Legend, ResponsiveContainer
} from "recharts";

const SIZE_OPTIONS = ["S", "M", "L", "XL", "XXL", "REGULAR_FIT"];

const defaultForm = {
  name: "",
  price: "",
  brand: "",
  category: "",
  gender: "",
  stock: 0,
  sizes: [],
  description: "",
  image: "",
};

// ─── Canvas Image Cropper Modal ───────────────────────────────────────────
function CropModal({ src, onDone, onCancel }) {
  const canvasRef = useRef(null);
  const imgRef    = useRef(null);
  const [crop, setCrop] = useState({ x: 30, y: 30, w: 200, h: 200 });
  const [dragging, setDragging]   = useState(null); // 'move' | 'resize'
  const [dragStart, setDragStart] = useState(null);

  const MIN = 60;

  // Draw image + crop rect every time crop changes
  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    const img    = imgRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext("2d");
    canvas.width  = img.naturalWidth  || img.width;
    canvas.height = img.naturalHeight || img.height;
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    // dark overlay
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // clear crop area
    ctx.clearRect(crop.x, crop.y, crop.w, crop.h);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    // border
    ctx.strokeStyle = "#667eea";
    ctx.lineWidth   = 2;
    ctx.strokeRect(crop.x, crop.y, crop.w, crop.h);
    // resize handle
    ctx.fillStyle = "#667eea";
    ctx.fillRect(crop.x + crop.w - 10, crop.y + crop.h - 10, 10, 10);
  }, [crop]);

  useEffect(() => { draw(); }, [draw]);

  const getPos = (e, canvas) => {
    const r   = canvas.getBoundingClientRect();
    const scX = canvas.width  / r.width;
    const scY = canvas.height / r.height;
    const cx  = e.clientX || (e.touches && e.touches[0].clientX);
    const cy  = e.clientY || (e.touches && e.touches[0].clientY);
    return { x: (cx - r.left) * scX, y: (cy - r.top) * scY };
  };

  const onMouseDown = (e) => {
    const pos = getPos(e, canvasRef.current);
    const { x, y, w, h } = crop;
    // resize handle (bottom-right 20×20)
    if (pos.x >= x + w - 20 && pos.y >= y + h - 20) {
      setDragging("resize");
    } else if (pos.x >= x && pos.x <= x + w && pos.y >= y && pos.y <= y + h) {
      setDragging("move");
    }
    setDragStart({ mx: pos.x, my: pos.y, ox: x, oy: y, ow: w, oh: h });
  };

  const onMouseMove = (e) => {
    if (!dragging || !dragStart) return;
    const pos = getPos(e, canvasRef.current);
    const dx  = pos.x - dragStart.mx;
    const dy  = pos.y - dragStart.my;
    const canvas = canvasRef.current;
    if (dragging === "move") {
      setCrop(c => ({
        ...c,
        x: Math.max(0, Math.min(dragStart.ox + dx, canvas.width  - c.w)),
        y: Math.max(0, Math.min(dragStart.oy + dy, canvas.height - c.h)),
      }));
    } else {
      setCrop(c => ({
        ...c,
        w: Math.max(MIN, Math.min(dragStart.ow + dx, canvas.width  - c.x)),
        h: Math.max(MIN, Math.min(dragStart.oh + dy, canvas.height - c.y)),
      }));
    }
  };

  const onMouseUp = () => { setDragging(null); setDragStart(null); };

  const doCrop = () => {
    const img = imgRef.current;
    const out = document.createElement("canvas");
    // scale crop rect to natural image dimensions
    const scX = img.naturalWidth  / (canvasRef.current.width);
    const scY = img.naturalHeight / (canvasRef.current.height);
    
    // Cap the output size to max 600x600 to reduce file size
    let width = crop.w * scX;
    let height = crop.h * scY;
    
    if (width > 600 || height > 600) {
      const scale = Math.min(600 / width, 600 / height);
      width *= scale;
      height *= scale;
    }
    
    out.width  = width;
    out.height = height;
    out.getContext("2d").drawImage(
      img,
      crop.x * scX, crop.y * scY,
      crop.w * scX, crop.h * scY,
      0, 0, width, height
    );
    // Use lower JPEG quality (0.7) for faster uploads and smaller file size
    onDone(out.toDataURL("image/jpeg", 0.7));
  };

  return (
    <div style={{
      position:"fixed",inset:0,background:"rgba(0,0,0,0.75)",
      zIndex:9999,display:"flex",alignItems:"center",justifyContent:"center",flexDirection:"column",gap:16
    }}>
      <div style={{ background:"#fff",borderRadius:14,padding:16,maxWidth:"90vw",maxHeight:"80vh",overflow:"auto" }}>
        <p style={{ margin:"0 0 10px",fontWeight:600,color:"#2d3748",fontSize:15 }}>
          🖼️ Drag to move the crop box · Drag bottom-right corner to resize
        </p>
        {/* Hidden img element used as draw source */}
        <img ref={imgRef} src={src} alt="crop-src"
          style={{ display:"none" }}
          onLoad={() => {
            const img = imgRef.current;
            setCrop({ x:30, y:30, w: Math.min(200, img.naturalWidth-60), h: Math.min(200, img.naturalHeight-60) });
            draw();
          }}
        />
        <canvas
          ref={canvasRef}
          style={{ maxWidth:"100%",cursor: dragging ? "grabbing" : "crosshair", borderRadius:8, display:"block" }}
          onMouseDown={onMouseDown}
          onMouseMove={onMouseMove}
          onMouseUp={onMouseUp}
          onMouseLeave={onMouseUp}
        />
      </div>
      <div style={{ display:"flex",gap:12 }}>
        <button onClick={doCrop} style={{
          background:"linear-gradient(135deg,#667eea,#764ba2)",color:"#fff",
          border:"none",padding:"10px 28px",borderRadius:10,fontWeight:700,fontSize:15,cursor:"pointer"
        }}>✂️ Crop & Use</button>
        <button onClick={onCancel} style={{
          background:"#f7fafc",color:"#4a5568",border:"1.5px solid #e2e8f0",
          padding:"10px 22px",borderRadius:10,fontWeight:600,fontSize:14,cursor:"pointer"
        }}>Cancel</button>
      </div>
    </div>
  );
}
// ───────────────────────────────────────────────────────────────────────────

function Admin() {
  const { user, logout } = useAuth();
  const [formData, setFormData] = useState(defaultForm);
  const [clothes, setClothes] = useState([]);
  const [editId, setEditId] = useState(null);
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [orders, setOrders] = useState([]);
  const [users, setUsers] = useState([]);
  const [monthlyOrders, setMonthlyOrders] = useState([]);
  const [monthlyFinancials, setMonthlyFinancials] = useState([]);
  const [offers, setOffers] = useState([]);
  const [offerForm, setOfferForm] = useState({
    title: "",
    description: "",
    offerType: "SPECIFIC_ITEM",
    discountType: "PERCENTAGE",
    discountValue: "",
    promoCode: "",
    expiryDate: "",
    isActive: true,
    buyQuantity: "",
    getQuantity: "",
    minimumAmount: "",
    requiresPromoCode: false,
  });
  const [selectedProducts, setSelectedProducts] = useState([]);
  const [editingOfferId, setEditingOfferId] = useState(null);
  const [showOfferForm, setShowOfferForm] = useState(false);

  // Order Management States
  const [finances, setFinances] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [orderForm, setOrderForm] = useState({
    items: [],
    totalAmount: "",
    status: "Pending",
    userName: "",
    userEmail: "",
  });
  const [financeForm, setFinanceForm] = useState({
    amount: "",
    method: "Credit Card",
    status: "Pending",
    orderId: "",
    description: "",
  });
  const [reviewForm, setReviewForm] = useState({
    clothId: "",
    rating: 5,
    comment: "",
    userName: "",
  });
  const [editingOrderId, setEditingOrderId] = useState(null);
  const [editingFinanceId, setEditingFinanceId] = useState(null);
  const [editingReviewId, setEditingReviewId] = useState(null);
  const [showProductForm, setShowProductForm] = useState(false);
  const [showOrderForm, setShowOrderForm] = useState(false);
  const [showFinanceForm, setShowFinanceForm] = useState(false);
  const [showReviewForm, setShowReviewForm] = useState(false);
  
  // Filter States
  const [filterGenders, setFilterGenders] = useState([]);
  const [filterCategories, setFilterCategories] = useState([]);
  const [filterAvailable, setFilterAvailable] = useState(false); // Show only available items
  
  const genderOptions = ["Men", "Women", "Unisex", "Kids"];
  const categoryOptions = ["T-Shirt", "Shirt", "Trouser", "Jeans", "Dress", "Skirt", "Jacket", "Hoodie", "Shorts", "Suit", "Saree", "Kurti", "Activewear", "Accessories", "Other"];
  
  // Filter products based on selected gender, category, and availability
  const filteredClothes = clothes.filter(cloth => {
    const genderMatch = filterGenders.length === 0 || filterGenders.includes(cloth.gender);
    const categoryMatch = filterCategories.length === 0 || filterCategories.includes(cloth.category);
    const availabilityMatch = !filterAvailable || (cloth.stock > 0); // Only show items with stock > 0 if filter is active
    return genderMatch && categoryMatch && availabilityMatch;
  });
  
  const toggleGenderFilter = (gender) => {
    setFilterGenders(prev => 
      prev.includes(gender) 
        ? prev.filter(g => g !== gender)
        : [...prev, gender]
    );
  };
  
  const toggleCategoryFilter = (category) => {
    setFilterCategories(prev => 
      prev.includes(category) 
        ? prev.filter(c => c !== category)
        : [...prev, category]
    );
  };
  
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!user || user.email !== "admin@swag.com") {
      navigate("/auth");
    } else {
      fetchClothes();
      loadDashboardData();
      fetchOffers();
      fetchFinances();
      fetchReviews();
    }
    // eslint-disable-next-line
  }, [user]);

  const loadDashboardData = async () => {
    try {
      const api = "http://localhost:5001/api";
      const [ordersRes, usersRes, moRes, mfRes] = await Promise.all([
        axios.get(`${api}/orders`),
        axios.get(`${api}/users`),
        axios.get(`${api}/stats/orders-per-month`),
        axios.get(`${api}/stats/finance-per-month`)
      ]);
      setOrders(ordersRes.data || []);
      setUsers(usersRes.data || []);
      setMonthlyOrders(moRes.data || []);
      setMonthlyFinancials(mfRes.data || []);
    } catch (err) {
      console.error("Dashboard load error", err);
    }
  };

  const totalOrders = orders.length;
  const totalIncome = monthlyFinancials.reduce((s, m) => s + (m.income || 0), 0);
  const totalOutcome = monthlyFinancials.reduce((s, m) => s + (m.outcome || 0), 0);
  const balance = totalIncome - totalOutcome;

  const fetchClothes = async () => {
    try {
      console.log("⏳ Fetching clothes from backend...");
      const res = await axios.get("http://localhost:5001/api/clothes", {
        timeout: 30000 // 30 second timeout (increased from 10s)
      });
      // Backend returns { data: [...], pagination: {...} }
      if (res.data && res.data.data && Array.isArray(res.data.data)) {
        setClothes(res.data.data);
        console.log("✓ Clothes fetched successfully:", res.data.data.length, "items");
      } else {
        console.error("❌ Invalid response format:", res.data);
        alert("Error: Invalid data format from server");
      }
    } catch (err) {
      if (err.code === "ECONNABORTED") {
        console.error("❌ Fetch timeout: Request exceeded 30 seconds. Backend may be slow or offline.");
        alert("❌ Connection timeout - Backend is taking too long to respond.\n\nMake sure:\n1. Backend server is running (npm start in /backend)\n2. MongoDB is connected\n3. Port 5000 is available");
      } else if (err.code === "ECONNREFUSED") {
        console.error("❌ Connection refused: Backend server is not running on port 5000");
        alert("❌ Cannot connect to backend.\n\nStart backend with: cd backend && npm start");
      } else {
        const errorMsg = err.response?.data?.message || err.message || "Failed to fetch clothes";
        console.error("❌ Fetch error:", errorMsg);
        alert(`Failed to load inventory: ${errorMsg}`);
      }
    }
  };

  const handleChange = (e) => {
    if (e.target.name === "image") {
      const file = e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onloadend = () => {
        // Open the crop modal instead of directly saving the raw image
        setCropSrc(reader.result);
        setShowCropper(true);
      };
      reader.readAsDataURL(file);
    } else {
      let value = e.target.value;
      const fieldName = e.target.name;

      // ===== STRING FIELDS VALIDATION (name, brand, description) =====
      if (fieldName === "name" || fieldName === "brand" || fieldName === "description") {
        // Remove any numbers from the input
        value = value.replace(/[0-9]/g, "");
        
        // If value starts with "-", remove it
        if (value.startsWith("-")) {
          value = value.substring(1);
        }
      }

      // ===== NUMBER FIELDS VALIDATION (price, stock) =====
      if (fieldName === "price" || fieldName === "stock") {
        // Allow only numbers and decimal point (for price)
        if (fieldName === "price") {
          value = value.replace(/[^0-9.]/g, "");
          // Prevent multiple decimal points
          if ((value.match(/\./g) || []).length > 1) {
            value = value.replace(/\.+/g, ".");
            value = value.substring(0, value.lastIndexOf(".") + 3); // Keep max 2 decimal places
          }
        } else {
          // Stock field - only integers
          value = value.replace(/[^0-9]/g, "");
        }
        
        // Don't allow negative numbers
        if (value.startsWith("-")) {
          value = value.substring(1);
        }
      }

      setFormData({ ...formData, [fieldName]: value });
    }
  };

  const handleCropDone = (croppedDataUrl) => {
    setFormData((f) => ({ ...f, image: croppedDataUrl }));
    setShowCropper(false);
    setCropSrc(null);
  };

  const handleCropCancel = () => {
    setShowCropper(false);
    setCropSrc(null);
  };

  // ── Image crop state ──
  const [cropSrc, setCropSrc]         = useState(null);
  const [showCropper, setShowCropper] = useState(false);

  // Toggle a size checkbox on/off
  const toggleSize = (size) => {
    setFormData((f) => ({
      ...f,
      sizes: f.sizes.includes(size)
        ? f.sizes.filter((s) => s !== size)
        : [...f.sizes, size],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Validation: required fields
    if (!formData.name || !formData.name.trim()) {
      alert("Product name is required");
      return;
    }
    if (!formData.price || formData.price <= 0) {
      alert("Please enter a valid price (must be greater than 0)");
      return;
    }
    if (!formData.image) {
      alert("Please select an image");
      return;
    }

    const price = parseFloat(formData.price);
    if (isNaN(price)) {
      alert("Price must be a valid number");
      return;
    }

    const payload = {
      name: formData.name.trim(),
      price: price,
      brand: formData.brand || "SWAG",
      category: formData.category || "General",
      gender: formData.gender || "Unisex",
      stock: parseInt(formData.stock) || 0,
      sizes: formData.sizes || [],
      description: formData.description || "",
      image: formData.image,
    };

    setLoading(true);
    const operationType = editId ? "Update" : "Create";
    try {
      console.log(`⏳ ${operationType}ing product...`);
      console.log("📦 Payload size:", JSON.stringify(payload).length, "bytes");
      let response;
      if (editId) {
        response = await axios.put(`http://localhost:5001/api/clothes/${editId}`, payload, {
          timeout: 60000 // 60 second timeout for updates (large images)
        });
        console.log("✓ Product updated in database:", response.data);
        alert("✓ Product updated successfully!");
      } else {
        response = await axios.post("http://localhost:5001/api/clothes", payload, {
          timeout: 60000 // 60 second timeout for creation (large images)
        });
        const productId = response.data.productId;
        console.log("✓ Product created in database:", response.data);
        alert(`✓ Product added successfully!\n\nProduct ID: ${productId}`);
      }
      
      // Reset form and refresh data
      setFormData(defaultForm);
      setEditId(null);
      // Scroll to top to see the success message
      window.scrollTo({ top: 0, behavior: "smooth" });
      
      // Reload from database to verify save
      console.log("⏳ Reloading inventory from database...");
      await fetchClothes();
      setShowProductForm(false);
      console.log("✓ Inventory reloaded - data confirmed saved");
    } catch (err) {
      const errorMsg = err.code === "ECONNABORTED" 
        ? "Request timeout - server is taking too long"
        : err.response?.data?.message || err.message || "Error saving data";
      console.error(`✗ ${operationType} failed:`, err.response?.data || err);
      alert(`✗ ${operationType} failed:\n${errorMsg}`);
    }
    setLoading(false);
  };

  const handleEdit = (cloth) => {
    setEditId(cloth._id);
    setFormData({
      name: cloth.name,
      price: cloth.price,
      brand: cloth.brand || "",
      category: cloth.category || "",
      gender: cloth.gender || "",
      stock: cloth.stock || 0,
      sizes: Array.isArray(cloth.sizes) ? cloth.sizes : cloth.sizes.split(",").map(s => s.trim()),
      description: cloth.description,
      image: cloth.image,
    });
    setShowProductForm(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this product? This cannot be undone.")) return;
    
    setLoading(true);
    try {
      console.log("⏳ Deleting product...");
      await axios.delete(`http://localhost:5001/api/clothes/${id}`, {
        timeout: 30000 // 30 second timeout
      });
      console.log("✓ Product deleted from database");
      
      // Reload to verify deletion
      console.log("⏳ Reloading inventory...");
      await fetchClothes();
      console.log("✓ Inventory reloaded - deletion confirmed");
      alert("✓ Product deleted successfully!");
    } catch (err) {
      const errorMsg = err.code === "ECONNABORTED"
        ? "Request timeout - server is taking too long"
        : err.response?.data?.message || err.message || "Failed to delete product";
      console.error("✗ Delete failed:", err.response?.data || err);
      alert(`✗ Delete failed:\n${errorMsg}`);
    }
    setLoading(false);
  };

  // ===== OFFERS HANDLERS =====
  const fetchOffers = async () => {
    try {
      const response = await axios.get("http://localhost:5001/api/offers");
      setOffers(response.data);
    } catch (error) {
      console.error("Error fetching offers:", error);
    }
  };

  const fetchFinances = async () => {
    try {
      const response = await axios.get("http://localhost:5001/api/finance");
      setFinances(response.data);
      console.log("[FINANCE FETCH] Retrieved", response.data.length, "transactions");
    } catch (error) {
      console.error("Error fetching finances:", error);
    }
  };

  const fetchReviews = async () => {
    try {
      const response = await axios.get("http://localhost:5001/api/reviews");
      setReviews(response.data);
      console.log("[REVIEW FETCH] Retrieved", response.data.length, "reviews");
    } catch (error) {
      console.error("Error fetching reviews:", error);
    }
  };

  // ===== ORDER HANDLERS =====
  const handleOrderInputChange = (e) => {
    const { name, value } = e.target;
    setOrderForm(prev => ({ ...prev, [name]: value }));
  };

  const handleOrderSubmit = async (e) => {
    e.preventDefault();
    if (!orderForm.userName || !orderForm.totalAmount) {
      alert("Please fill customer name and total amount");
      return;
    }
    setLoading(true);
    try {
      if (editingOrderId) {
        await axios.put(`http://localhost:5001/api/orders/${editingOrderId}`, orderForm, { timeout: 30000 });
        alert("\u2713 Order updated successfully!");
      } else {
        await axios.post("http://localhost:5001/api/orders", orderForm, { timeout: 30000 });
        alert("\u2713 Order created successfully!");
      }
      setOrderForm({ items: [], totalAmount: "", status: "Pending", userName: "", userEmail: "" });
      setEditingOrderId(null);
      setShowOrderForm(false);
      await loadDashboardData();
    } catch (err) {
      alert(`\u2717 Error: ${err.response?.data?.message || err.message}`);
    }
    setLoading(false);
  };

  const handleOrderDelete = async (id) => {
    if (!window.confirm("Delete this order?")) return;
    setLoading(true);
    try {
      await axios.delete(`http://localhost:5001/api/orders/${id}`, { timeout: 30000 });
      alert("\u2713 Order deleted successfully!");
      await loadDashboardData();
    } catch (err) {
      alert(`\u2717 Error: ${err.response?.data?.message || err.message}`);
    }
    setLoading(false);
  };

  const handleOrderEdit = (order) => {
    setEditingOrderId(order._id);
    setOrderForm({
      userName: order.userName || "",
      userEmail: order.userEmail || "",
      totalAmount: order.totalAmount || "",
      status: order.status || "Pending",
      items: order.items || [],
    });
    setShowOrderForm(true);
  };

  // ===== FINANCE HANDLERS =====
  const handleFinanceInputChange = (e) => {
    const { name, value } = e.target;
    setFinanceForm(prev => ({ ...prev, [name]: value }));
  };

  const handleFinanceSubmit = async (e) => {
    e.preventDefault();
    if (!financeForm.amount || !financeForm.method) {
      alert("Please fill amount and payment method");
      return;
    }
    setLoading(true);
    try {
      if (editingFinanceId) {
        await axios.put(`http://localhost:5001/api/finance/${editingFinanceId}`, financeForm, { timeout: 30000 });
        alert("\u2713 Transaction updated successfully!");
      } else {
        await axios.post("http://localhost:5001/api/finance", financeForm, { timeout: 30000 });
        alert("\u2713 Transaction recorded successfully!");
      }
      setFinanceForm({ amount: "", method: "Credit Card", status: "Pending", orderId: "", description: "" });
      setEditingFinanceId(null);
      setShowFinanceForm(false);
      await fetchFinances();
    } catch (err) {
      alert(`\u2717 Error: ${err.response?.data?.message || err.message}`);
    }
    setLoading(false);
  };

  const handleFinanceDelete = async (id) => {
    if (!window.confirm("Delete this transaction?")) return;
    setLoading(true);
    try {
      await axios.delete(`http://localhost:5001/api/finance/${id}`, { timeout: 30000 });
      alert("\u2713 Transaction deleted successfully!");
      await fetchFinances();
    } catch (err) {
      alert(`\u2717 Error: ${err.response?.data?.message || err.message}`);
    }
    setLoading(false);
  };

  const handleFinanceEdit = (finance) => {
    setEditingFinanceId(finance._id);
    setFinanceForm({
      amount: finance.amount || "",
      method: finance.method || "Credit Card",
      status: finance.status || "Pending",
      orderId: finance.orderId || "",
      description: finance.description || "",
    });
    setShowFinanceForm(true);
  };

  // ===== REVIEW HANDLERS =====
  const handleReviewInputChange = (e) => {
    const { name, value } = e.target;
    setReviewForm(prev => ({ ...prev, [name]: value }));
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewForm.userName || !reviewForm.clothId) {
      alert("Please fill customer name and select product");
      return;
    }
    setLoading(true);
    try {
      if (editingReviewId) {
        await axios.put(`http://localhost:5001/api/reviews/${editingReviewId}`, reviewForm, { timeout: 30000 });
        alert("\u2713 Review updated successfully!");
      } else {
        await axios.post("http://localhost:5001/api/reviews", reviewForm, { timeout: 30000 });
        alert("\u2713 Review added successfully!");
      }
      setReviewForm({ clothId: "", rating: 5, comment: "", userName: "" });
      setEditingReviewId(null);
      setShowReviewForm(false);
      await fetchReviews();
    } catch (err) {
      alert(`\u2717 Error: ${err.response?.data?.message || err.message}`);
    }
    setLoading(false);
  };

  const handleReviewDelete = async (id) => {
    if (!window.confirm("Delete this review?")) return;
    setLoading(true);
    try {
      await axios.delete(`http://localhost:5001/api/reviews/${id}`, { timeout: 30000 });
      alert("\u2713 Review deleted successfully!");
      await fetchReviews();
    } catch (err) {
      alert(`\u2717 Error: ${err.response?.data?.message || err.message}`);
    }
    setLoading(false);
  };

  const handleReviewEdit = (review) => {
    setEditingReviewId(review._id);
    setReviewForm({
      clothId: review.clothId || "",
      rating: review.rating || 5,
      comment: review.comment || "",
      userName: review.userName || "",
    });
    setShowReviewForm(true);
  };

  const handleOfferInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setOfferForm(prev => ({
      ...prev,
      [name]: type === "checkbox" ? checked : value
    }));
  };

  const handleOfferTypeChange = (type) => {
    setOfferForm(prev => ({ ...prev, offerType: type }));
    setSelectedProducts([]);
  };

  const toggleProductSelection = (productId) => {
    setSelectedProducts(prev =>
      prev.includes(productId)
        ? prev.filter(id => id !== productId)
        : [...prev, productId]
    );
  };

  const handleOfferSubmit = async (e) => {
    e.preventDefault();
    
    // Validate: Promo Code is required only if requiresPromoCode is true
    if (offerForm.requiresPromoCode && !offerForm.promoCode.trim()) {
      alert("Please enter a promo code or disable the promo code requirement");
      return;
    }

    const submitData = {
      ...offerForm,
      applicableProducts: offerForm.offerType === "SPECIFIC_ITEM" ? selectedProducts : [],
    };

    try {
      if (editingOfferId) {
        await axios.put(`http://localhost:5001/api/offers/${editingOfferId}`, submitData);
        alert("Offer updated successfully!");
      } else {
        await axios.post("http://localhost:5001/api/offers", submitData);
        alert("Offer created successfully!");
      }
      resetOfferForm();
      fetchOffers();
    } catch (error) {
      console.error("Error saving offer:", error);
      alert("Error saving offer");
    }
  };

  const handleOfferEdit = (offer) => {
    setOfferForm({
      title: offer.title || "",
      description: offer.description || "",
      offerType: offer.offerType || "SPECIFIC_ITEM",
      discountType: offer.discountType || "PERCENTAGE",
      discountValue: offer.discountValue || "",
      promoCode: offer.promoCode || "",
      expiryDate: offer.expiryDate?.split("T")[0] || "",
      isActive: offer.isActive !== false,
      buyQuantity: offer.buyQuantity || "",
      getQuantity: offer.getQuantity || "",
      minimumAmount: offer.minimumAmount || "",
      requiresPromoCode: offer.requiresPromoCode || false,
    });
    setSelectedProducts(offer.applicableProducts || []);
    setEditingOfferId(offer._id);
    setShowOfferForm(true);
  };

  const handleOfferDelete = async (id) => {
    if (window.confirm("Are you sure you want to delete this offer?")) {
      try {
        await axios.delete(`http://localhost:5001/api/offers/${id}`);
        alert("Offer deleted successfully!");
        fetchOffers();
      } catch (error) {
        console.error("Error deleting offer:", error);
        alert("Error deleting offer");
      }
    }
  };

  const resetOfferForm = () => {
    setOfferForm({
      title: "",
      description: "",
      offerType: "SPECIFIC_ITEM",
      discountType: "PERCENTAGE",
      discountValue: "",
      promoCode: "",
      expiryDate: "",
      isActive: true,
      buyQuantity: "",
      getQuantity: "",
      minimumAmount: "",
      requiresPromoCode: false,
    });
    setSelectedProducts([]);
    setEditingOfferId(null);
    setShowOfferForm(false);
  };

  // Dashboard stats
  const stats = {
    totalRevenue: 216000,
    totalProducts: clothes.length,
    totalClients: users.length,
    loyaltyRate: 78,
    monthlyRevenue: 15000,
    newCustomers: 42
  };

  // Recent activities data
  const recentActivities = [
    { id: 1, user: "Francisco Gibbs", action: "created invoice", invoice: "PQ-449TC", time: "Today, 12:26PM" },
    { id: 2, user: "Juni Now", action: "paid invoice", invoice: "JL-34328", time: "Today, 11:45AM" },
    { id: 3, user: "System", action: "reminder sent to", client: "Chester Corp", invoice: "JL-34328", time: "Yesterday, 3:30PM" },
  ];

  // Recent invoices data
  const recentInvoices = [
    { id: "PQ-449TC", date: "3 Jul, 2020", client: "Daniel Padilla", amount: "$2,450", status: "Paid" },
    { id: "IN-991LJ", date: "21 May, 2021", client: "Christina Jacobs", amount: "$14,810", status: "Pending" },
    { id: "UV-2319A", date: "14 Apr, 2020", client: "Elizabeth Bailey", amount: "$450", status: "Paid" },
  ];

  // Render different content based on route
  const renderContent = () => {
    switch (location.pathname) {
      case "/dashboard":
        return (
          <>
            {/* Stats Cards */}
            <div className="stats-grid">
              <div className="stat-card">
                <div className="stat-icon" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)' }}>
                  <FiDollarSign />
                </div>
                <div className="stat-info">
                  <h3>Total Revenue</h3>
                  <p className="stat-value">Rs. {(stats.totalRevenue / 1000).toFixed(1)}k</p>
                  <p className="stat-change">+$80.9</p>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-icon" style={{ background: 'linear-gradient(135deg, #f093fb 0%, #f5576c 100%)' }}>
                  <FiPackage />
                </div>
                <div className="stat-info">
                  <h3>Products</h3>
                  <p className="stat-value">{stats.totalProducts}</p>
                  <p className="stat-change">+$19.9</p>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-icon" style={{ background: 'linear-gradient(135deg, #4facfe 0%, #00f2fe 100%)' }}>
                  <FiUsers />
                </div>
                <div className="stat-info">
                  <h3>Clients</h3>
                  <p className="stat-value">{stats.totalClients}</p>
                  <p className="stat-change">+$9.9</p>
                </div>
              </div>

              <div className="stat-card">
                <div className="stat-icon" style={{ background: 'linear-gradient(135deg, #43e97b 0%, #38f9d7 100%)' }}>
                  <FiActivity />
                </div>
                <div className="stat-info">
                  <h3>Loyalty Rate</h3>
                  <p className="stat-value">{stats.loyaltyRate}%</p>
                  <p className="stat-change">+$8.9</p>
                </div>
              </div>
            </div>

            <div className="content-grid">
              {/* Left Column */}
              <div className="left-column">
                {/* Financial Charts */}
                <div className="card">
                  <div className="card-header">
                    <h3>Monthly Revenue</h3>
                    <select className="chart-filter">
                      <option>This Month</option>
                      <option>Last Month</option>
                      <option>Last 6 Months</option>
                    </select>
                  </div>
                  <div className="chart-container">
                    <ResponsiveContainer width="100%" height={200}>
                      <LineChart data={monthlyFinancials}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
                        <XAxis dataKey="month" stroke="#718096" fontSize={12} />
                        <YAxis stroke="#718096" fontSize={12} />
                        <Tooltip />
                        <Line 
                          type="monotone" 
                          dataKey="income" 
                          stroke="#667eea" 
                          strokeWidth={3}
                          dot={{ r: 4 }}
                          activeDot={{ r: 6 }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="chart-footer">
                    <div className="revenue-total">
                      <span className="revenue-label">Current Month</span>
                      <span className="revenue-value">${stats.monthlyRevenue.toLocaleString()}</span>
                    </div>
                  </div>
                </div>

                {/* Financial Summary */}
                <div className="card">
                  <div className="card-header">
                    <h3>Financial Summary</h3>
                  </div>
                  <div className="financial-summary">
                    <div className="financial-item">
                      <div className="financial-label">
                        <FiTrendingUp /> Total Income
                      </div>
                      <div className="financial-value income">${totalIncome.toFixed(2)}</div>
                    </div>
                    <div className="financial-item">
                      <div className="financial-label">
                        <FiTrendingUp /> Total Outcome
                      </div>
                      <div className="financial-value outcome">${totalOutcome.toFixed(2)}</div>
                    </div>
                    <div className="financial-item total">
                      <div className="financial-label">
                        <FiBarChart2 /> Net Balance
                      </div>
                      <div className="financial-value balance">${balance.toFixed(2)}</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column */}
              <div className="right-column">
                {/* Recent Activities */}
                <div className="card">
                  <div className="card-header">
                    <h3>Recent Activities</h3>
                  </div>
                  <div className="activities-list">
                    {recentActivities.map(activity => (
                      <div key={activity.id} className="activity-item">
                        <div className="activity-avatar">
                          {activity.user.charAt(0)}
                        </div>
                        <div className="activity-details">
                          <p>
                            <strong>{activity.user}</strong> {activity.action} 
                            {activity.invoice && <span className="invoice-tag"> {activity.invoice}</span>}
                            {activity.client && <> to <strong>{activity.client}</strong></>}
                          </p>
                          <span className="activity-time">{activity.time}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Orders Chart */}
                <div className="card">
                  <div className="card-header">
                    <h3>Orders Overview</h3>
                  </div>
                  <div className="chart-container">
                    <ResponsiveContainer width="100%" height={200}>
                      <AreaChart data={monthlyOrders}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
                        <XAxis dataKey="month" stroke="#718096" fontSize={12} />
                        <YAxis stroke="#718096" fontSize={12} />
                        <Tooltip />
                        <Area 
                          type="monotone" 
                          dataKey="orders" 
                          stroke="#4facfe" 
                          fill="url(#colorOrders)" 
                          strokeWidth={2}
                        />
                        <defs>
                          <linearGradient id="colorOrders" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#4facfe" stopOpacity={0.8}/>
                            <stop offset="95%" stopColor="#4facfe" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>

            {/* Users Table */}
            <div className="card">
              <div className="card-header">
                <h3>Registered Users ({users.length})</h3>
              </div>
              <div className="users-table-container">
                <table className="users-table">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Joined</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map(user => (
                      <tr key={user._id}>
                        <td>
                          <div className="user-info">
                            <div className="user-avatar">
                              {user.name?.charAt(0) || 'U'}
                            </div>
                            <span>{user.name || 'Anonymous'}</span>
                          </div>
                        </td>
                        <td>{user.email}</td>
                        <td>{new Date(user.createdAt || Date.now()).toLocaleDateString()}</td>
                        <td>
                          <span className="status-badge active">Active</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        );

      case "/admin":
        return (
          <>
            {/* Products Section */}
            <div className="card">
              <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2>Product Inventory</h2>
                <button 
                  className="btn-primary" 
                  onClick={() => {
                    setFormData(defaultForm);
                    setEditId(null);
                    setShowProductForm(true);
                  }}
                >
                  <FiPlus /> Add New Product
                </button>
              </div>

              {/* Product Form Modal */}
              {showProductForm && (
                <div className="modal-overlay">
                  <div className="modal-content product-modal">
                    <div className="modal-header">
                      <h3>{editId ? "Edit Product" : "Add New Product"}</h3>
                      <button className="close-btn" onClick={() => setShowProductForm(false)}>×</button>
                    </div>

                    <form onSubmit={handleSubmit} className="admin-form">
                      <div className="form-grid">
                        <div className="form-group">
                          <label>Product Name *</label>
                          <input name="name" placeholder="Enter product name" value={formData.name} onChange={handleChange} />
                        </div>
                        <div className="form-group">
                          <label>Price *</label>
                          <input name="price" type="number" placeholder="0.00" value={formData.price} onChange={handleChange} />
                        </div>
                        <div className="form-group">
                          <label>Stock (Available Items)</label>
                          <input name="stock" type="number" placeholder="0" value={formData.stock} onChange={handleChange} min="0" />
                        </div>
                        <div className="form-group">
                          <label>Brand (for Auto ID)</label>
                          <input name="brand" placeholder="e.g., Nike, Adidas, SWAG" value={formData.brand} onChange={handleChange} />
                          {formData.brand && <small style={{color: "#667eea", marginTop: "4px", display: "block"}}>ID format: {(formData.category || "GEN").substring(0, 3).toUpperCase()}-{(formData.brand || "SWG").substring(0, 3).toUpperCase()}-XXXX</small>}
                        </div>
                        <div className="form-group">
                          <label>Category</label>
                          <select name="category" value={formData.category} onChange={handleChange}>
                            <option value="">-- Select Category --</option>
                            <option value="T-Shirt">👕 T-Shirt</option>
                            <option value="Shirt">👔 Shirt</option>
                            <option value="Trouser">👖 Trouser</option>
                            <option value="Jeans">🩻 Jeans</option>
                            <option value="Dress">👗 Dress</option>
                            <option value="Skirt">🩱 Skirt</option>
                            <option value="Jacket">🧥 Jacket</option>
                            <option value="Hoodie">👕 Hoodie</option>
                            <option value="Shorts">🩲 Shorts</option>
                            <option value="Suit">🤵 Suit</option>
                            <option value="Saree">🥻 Saree</option>
                            <option value="Kurti">👘 Kurti</option>
                            <option value="Activewear">🏃 Activewear</option>
                            <option value="Accessories">👜 Accessories</option>
                            <option value="Other">📦 Other</option>
                          </select>
                        </div>
                        <div className="form-group">
                          <label>Gender</label>
                          <select name="gender" value={formData.gender} onChange={handleChange}>
                            <option value="">-- Select Gender --</option>
                            <option value="Men">👨 Men</option>
                            <option value="Women">👩 Women</option>
                            <option value="Unisex">👥 Unisex</option>
                            <option value="Kids">🧒 Kids</option>
                          </select>
                        </div>
                        <div className="form-group full-width">
                          <label>Sizes</label>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", marginTop: "6px" }}>
                            {SIZE_OPTIONS.map((size) => (
                              <label
                                key={size}
                                style={{
                                  display: "flex", alignItems: "center", gap: "6px",
                                  padding: "6px 14px", borderRadius: "8px", cursor: "pointer",
                                  fontWeight: 500, fontSize: "13px",
                                  background: formData.sizes.includes(size) ? "#667eea" : "#f0f4ff",
                                  color: formData.sizes.includes(size) ? "#fff" : "#4a5568",
                                  border: `1.5px solid ${formData.sizes.includes(size) ? "#667eea" : "#c3cff7"}`,
                                  transition: "all 0.2s", userSelect: "none"
                                }}
                              >
                                <input
                                  type="checkbox"
                                  style={{ display: "none" }}
                                  checked={formData.sizes.includes(size)}
                                  onChange={() => toggleSize(size)}
                                />
                                {formData.sizes.includes(size) ? "✓ " : ""}{size}
                              </label>
                            ))}
                          </div>
                        </div>
                        <div className="form-group full-width">
                          <label>Description</label>
                          <textarea name="description" placeholder="Product description" value={formData.description} onChange={handleChange} rows="3" />
                        </div>
                        <div className="form-group full-width">
                          <label>Product Image</label>
                          <input name="image" type="file" accept="image/*" onChange={handleChange} className="file-input" />
                          {formData.image && (
                            <div style={{ marginTop: 10, display: "flex", alignItems: "flex-end", gap: 12 }}>
                              <img src={formData.image} alt="preview" className="preview-img"
                                style={{ width: 90, height: 90, objectFit: "cover", borderRadius: 10, border: "2px solid #667eea" }}
                              />
                              <button type="button"
                                onClick={() => { setCropSrc(formData.image); setShowCropper(true); }}
                                style={{
                                  background: "#f0f4ff", color: "#667eea",
                                  border: "1.5px solid #c3cff7", borderRadius: 8,
                                  padding: "6px 14px", fontSize: 13, fontWeight: 600, cursor: "pointer"
                                }}
                              >
                                ✂️ Re-Crop
                              </button>
                              <span style={{ fontSize: 12, color: "#a0aec0" }}>Image cropped ✅</span>
                            </div>
                          )}
                        </div>
                      </div>
                      
                      <div className="form-actions">
                        <button type="submit" className="btn-save" disabled={loading}>
                          {loading ? "Saving..." : editId ? "Update Product" : "Add Product"}
                        </button>
                        <button
                          type="button"
                          className="btn-cancel"
                          onClick={() => {
                            setFormData(defaultForm);
                            setEditId(null);
                            setShowProductForm(false);
                          }}
                        >
                          Cancel
                        </button>
                      </div>
                    </form>
                  </div>
                </div>
              )}

              {/* Crop Modal */}
              {showCropper && cropSrc && (
                <CropModal
                  src={cropSrc}
                  onDone={handleCropDone}
                  onCancel={handleCropCancel}
                />
              )}

              {/* Product List */}
              <div className="products-section">
                <h3>Product List ({filteredClothes.length})</h3>
                
                {/* Filter Section */}
                <div style={{background: "#f7fafc", padding: "20px", borderRadius: "10px", marginBottom: "20px", border: "1px solid #e2e8f0"}}>
                  {/* Gender Filter */}
                  <div style={{marginBottom: "20px"}}>
                    <label style={{fontSize: "14px", fontWeight: "600", color: "#2d3748", marginBottom: "10px", display: "block"}}>
                      👥 Select Gender(s)
                    </label>
                    <div style={{display: "flex", gap: "10px", flexWrap: "wrap"}}>
                      {genderOptions.map(gender => (
                        <button
                          key={gender}
                          type="button"
                          onClick={() => toggleGenderFilter(gender)}
                          style={{
                            padding: "8px 16px",
                            borderRadius: "8px",
                            border: filterGenders.includes(gender) ? "2px solid #667eea" : "1px solid #cbd5e0",
                            background: filterGenders.includes(gender) ? "#f0f4ff" : "#fff",
                            color: filterGenders.includes(gender) ? "#667eea" : "#4a5568",
                            cursor: "pointer",
                            fontWeight: filterGenders.includes(gender) ? "600" : "500",
                            fontSize: "13px",
                            transition: "all 0.2s"
                          }}
                        >
                          {filterGenders.includes(gender) ? "✓ " : ""}{gender}
                        </button>
                      ))}
                    </div>
                  </div>
                  
                  {/* Category Filter */}
                  <div>
                    <label style={{fontSize: "14px", fontWeight: "600", color: "#2d3748", marginBottom: "10px", display: "block"}}>
                      📦 Select Category(ies)
                    </label>
                    <div style={{display: "flex", gap: "10px", flexWrap: "wrap"}}>
                      {categoryOptions.map(category => (
                        <button
                          key={category}
                          type="button"
                          onClick={() => toggleCategoryFilter(category)}
                          style={{
                            padding: "8px 16px",
                            borderRadius: "8px",
                            border: filterCategories.includes(category) ? "2px solid #667eea" : "1px solid #cbd5e0",
                            background: filterCategories.includes(category) ? "#f0f4ff" : "#fff",
                            color: filterCategories.includes(category) ? "#667eea" : "#4a5568",
                            cursor: "pointer",
                            fontWeight: filterCategories.includes(category) ? "600" : "500",
                            fontSize: "13px",
                            transition: "all 0.2s"
                          }}
                        >
                          {filterCategories.includes(category) ? "✓ " : ""}{category}
                        </button>
                      ))}
                    </div>
                  </div>
                  
                  {/* Availability Filter */}
                  <div style={{marginTop: "20px"}}>
                    <label style={{fontSize: "14px", fontWeight: "600", color: "#2d3748", marginBottom: "10px", display: "block"}}>
                      📊 Availability
                    </label>
                    <div style={{display: "flex", gap: "10px"}}>
                      <button
                        type="button"
                        onClick={() => setFilterAvailable(!filterAvailable)}
                        style={{
                          padding: "8px 16px",
                          borderRadius: "8px",
                          border: filterAvailable ? "2px solid #48bb78" : "1px solid #cbd5e0",
                          background: filterAvailable ? "#f0fff4" : "#fff",
                          color: filterAvailable ? "#22543d" : "#4a5568",
                          cursor: "pointer",
                          fontWeight: filterAvailable ? "600" : "500",
                          fontSize: "13px",
                          transition: "all 0.2s"
                        }}
                      >
                        {filterAvailable ? "✓ " : ""}📦 In Stock Only
                      </button>
                    </div>
                  </div>
                  
                  {/* Clear Filters Button */}
                  {(filterGenders.length > 0 || filterCategories.length > 0 || filterAvailable) && (
                    <button
                      type="button"
                      onClick={() => {
                        setFilterGenders([]);
                        setFilterCategories([]);
                        setFilterAvailable(false);
                      }}
                      style={{
                        marginTop: "15px",
                        padding: "8px 16px",
                        borderRadius: "6px",
                        border: "1px solid #fc8181",
                        background: "#fff5f5",
                        color: "#c53030",
                        cursor: "pointer",
                        fontWeight: "600",
                        fontSize: "13px"
                      }}
                    >
                      🔄 Clear All Filters
                    </button>
                  )}
                </div>
                
                <div className="products-table-container">
                  <table className="products-table">
                    <thead>
                      <tr>
                        <th>Product ID</th>
                        <th>Image</th>
                        <th>Name</th>
                        <th>Price</th>
                        <th>Stock</th>
                        <th>Sizes</th>
                        <th>Description</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredClothes.map((cloth) => (
                        <tr key={cloth._id}>
                          <td><strong style={{color: "#667eea", fontFamily: "monospace"}}>{cloth.productId || "AUTO"}</strong></td>
                          <td><img src={cloth.image} alt={cloth.name} className="product-img" /></td>
                          <td><strong>{cloth.name}</strong></td>
                          <td className="price-cell">Rs. {cloth.price.toFixed(2)}</td>
                          <td style={{fontWeight: "600", color: cloth.stock > 0 ? "#22543d" : "#c53030"}}>
                            {cloth.stock > 0 ? `✓ ${cloth.stock} in stock` : "❌ Out of stock"}
                          </td>
                          <td>
                            <div className="size-tags">
                              {cloth.sizes.map((size, idx) => (
                                <span key={idx} className="size-tag">{size}</span>
                              ))}
                            </div>
                          </td>
                          <td className="description-cell">{cloth.description}</td>
                          <td>
                            <div className="action-buttons">
                              <button onClick={() => handleEdit(cloth)} className="btn-edit">
                                <FiEdit />
                              </button>
                              <button onClick={() => handleDelete(cloth._id)} className="btn-delete">
                                <FiTrash2 />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </>
        );

      case "/orders":
        return (
          <>
            <div className="card">
              <div className="card-header">
                <h2>📦 Order Management</h2>
                <button 
                  className="btn-primary" 
                  onClick={() => {
                    if (showOrderForm) {
                      setOrderForm({ items: [], totalAmount: "", status: "Pending", userName: "", userEmail: "" });
                      setEditingOrderId(null);
                    }
                    setShowOrderForm(!showOrderForm);
                  }}
                >
                  <FiPlus /> {showOrderForm ? "Cancel" : "New Order"}
                </button>
              </div>

              {showOrderForm && (
                <form onSubmit={handleOrderSubmit} className="admin-form">
                  <div className="form-grid">
                    <div className="form-group">
                      <label>Customer Name *</label>
                      <input name="userName" placeholder="e.g., Nimal Perera" value={orderForm.userName} onChange={handleOrderInputChange} required />
                    </div>
                    <div className="form-group">
                      <label>Email</label>
                      <input name="userEmail" placeholder="customer@example.com" type="email" value={orderForm.userEmail} onChange={handleOrderInputChange} />
                    </div>
                    <div className="form-group">
                      <label>Total Amount (Rs.) *</label>
                      <input name="totalAmount" placeholder="e.g., 5000" type="number" value={orderForm.totalAmount} onChange={handleOrderInputChange} required />
                    </div>
                    <div className="form-group">
                      <label>Status *</label>
                      <select name="status" value={orderForm.status} onChange={handleOrderInputChange}>
                        <option value="Pending">Pending</option>
                        <option value="Confirmed">Confirmed</option>
                        <option value="Shipped">Shipped</option>
                        <option value="Delivered">Delivered</option>
                        <option value="Cancelled">Cancelled</option>
                      </select>
                    </div>
                    <div className="form-group full-width">
                      <label>Notes</label>
                      <textarea placeholder="Order notes..." value={orderForm.items.join(",")} onChange={(e) => setOrderForm(prev => ({ ...prev, items: e.target.value.split(",") }))} rows="2" />
                    </div>
                  </div>
                  <div className="form-actions">
                    <button type="submit" className="btn-save">{editingOrderId ? "Update Order" : "Create Order"}</button>
                    <button type="button" className="btn-cancel" onClick={() => { setShowOrderForm(false); setEditingOrderId(null); }}>Cancel</button>
                  </div>
                </form>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h3>📋 Orders ({orders.length})</h3>
              </div>
              {orders.length === 0 ? (
                <p style={{ padding: "20px", textAlign: "center", color: "#718096" }}>No orders yet</p>
              ) : (
                <div className="orders-table-container">
                  <table className="orders-table">
                    <thead>
                      <tr>
                        <th>Order ID</th>
                        <th>Customer</th>
                        <th>Email</th>
                        <th>Amount</th>
                        <th>Status</th>
                        <th>Date</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.map(order => (
                        <tr key={order._id}>
                          <td>#{order._id.slice(-6)}</td>
                          <td>{order.userName || "N/A"}</td>
                          <td>{order.userEmail || "-"}</td>
                          <td className="price">Rs. {parseFloat(order.totalAmount || 0).toFixed(2)}</td>
                          <td>
                            <span className={`status-badge ${order.status?.toLowerCase() || "pending"}`}>
                              {order.status}
                            </span>
                          </td>
                          <td>{new Date(order.createdAt).toLocaleDateString()}</td>
                          <td>
                            <button onClick={() => handleOrderEdit(order)} className="btn-edit" style={{ marginRight: "5px" }}>
                              <FiEdit size={16} />
                            </button>
                            <button onClick={() => handleOrderDelete(order._id)} className="btn-delete">
                              <FiTrash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        );

      case "/finance":
        return (
          <>
            <div className="card">
              <div className="card-header">
                <h2>💰 Finance Management</h2>
                <button 
                  className="btn-primary" 
                  onClick={() => {
                    if (showFinanceForm) {
                      setFinanceForm({ amount: "", method: "Credit Card", status: "Pending", orderId: "", description: "" });
                      setEditingFinanceId(null);
                    }
                    setShowFinanceForm(!showFinanceForm);
                  }}
                >
                  <FiPlus /> {showFinanceForm ? "Cancel" : "New Transaction"}
                </button>
              </div>

              {showFinanceForm && (
                <form onSubmit={handleFinanceSubmit} className="admin-form">
                  <div className="form-grid">
                    <div className="form-group">
                      <label>Amount (Rs.) *</label>
                      <input name="amount" placeholder="e.g., 5000" type="number" step="0.01" value={financeForm.amount} onChange={handleFinanceInputChange} required />
                    </div>
                    <div className="form-group">
                      <label>Payment Method *</label>
                      <select name="method" value={financeForm.method} onChange={handleFinanceInputChange}>
                        <option value="Credit Card">Credit Card</option>
                        <option value="Bank Transfer">Bank Transfer</option>
                        <option value="Cash">Cash</option>
                        <option value="Online Payment">Online Payment</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Status *</label>
                      <select name="status" value={financeForm.status} onChange={handleFinanceInputChange}>
                        <option value="Pending">Pending</option>
                        <option value="Paid">Paid</option>
                        <option value="Failed">Failed</option>
                        <option value="Refunded">Refunded</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label>Order ID</label>
                      <input name="orderId" placeholder="(Optional)" value={financeForm.orderId} onChange={handleFinanceInputChange} />
                    </div>
                    <div className="form-group full-width">
                      <label>Description</label>
                      <textarea name="description" placeholder="e.g., TXN001" value={financeForm.description} onChange={handleFinanceInputChange} rows="2" />
                    </div>
                  </div>
                  <div className="form-actions">
                    <button type="submit" className="btn-save">{editingFinanceId ? "Update" : "Record"} Transaction</button>
                    <button type="button" className="btn-cancel" onClick={() => { setShowFinanceForm(false); setEditingFinanceId(null); }}>Cancel</button>
                  </div>
                </form>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h3>📊 Financial Summary</h3>
              </div>
              <div className="finance-grid">
                <div className="finance-card">
                  <div className="finance-icon" style={{ background: "#28a745" }}>
                    <FiDollarSign />
                  </div>
                  <div className="finance-details">
                    <h3>Total Income</h3>
                    <p className="finance-value">Rs. {totalIncome.toFixed(2)}</p>
                  </div>
                </div>
                <div className="finance-card">
                  <div className="finance-icon" style={{ background: "#dc3545" }}>
                    <FiCreditCard />
                  </div>
                  <div className="finance-details">
                    <h3>Total Expense</h3>
                    <p className="finance-value">Rs. {totalOutcome.toFixed(2)}</p>
                  </div>
                </div>
                <div className="finance-card">
                  <div className="finance-icon" style={{ background: "#667eea" }}>
                    <FiTrendingUp />
                  </div>
                  <div className="finance-details">
                    <h3>Net Profit</h3>
                    <p className="finance-value" style={{ color: "#28a745" }}>Rs. {balance.toFixed(2)}</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h3>💳 Transactions ({finances.length})</h3>
              </div>
              {finances.length === 0 ? (
                <p style={{ padding: "20px", textAlign: "center", color: "#718096" }}>No transactions recorded</p>
              ) : (
                <div className="orders-table-container">
                  <table className="orders-table">
                    <thead>
                      <tr>
                        <th>Transaction ID</th>
                        <th>Amount</th>
                        <th>Method</th>
                        <th>Status</th>
                        <th>Description</th>
                        <th>Date</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {finances.map(finance => (
                        <tr key={finance._id}>
                          <td>TXN{finance._id.slice(-4)}</td>
                          <td className="price">Rs. {parseFloat(finance.amount || 0).toFixed(2)}</td>
                          <td>{finance.method}</td>
                          <td>
                            <span className={`status-badge ${finance.status?.toLowerCase() || "pending"}`}>
                              {finance.status}
                            </span>
                          </td>
                          <td>{finance.description || "-"}</td>
                          <td>{new Date(finance.createdAt).toLocaleDateString()}</td>
                          <td>
                            <button onClick={() => handleFinanceEdit(finance)} className="btn-edit" style={{ marginRight: "5px" }}>
                              <FiEdit size={16} />
                            </button>
                            <button onClick={() => handleFinanceDelete(finance._id)} className="btn-delete">
                              <FiTrash2 size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h3>📈 Monthly Revenue Chart</h3>
              </div>
              <div className="chart-container-large">
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={monthlyFinancials}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eef2f7" />
                    <XAxis dataKey="month" stroke="#718096" />
                    <YAxis stroke="#718096" />
                    <Tooltip />
                    <Legend />
                    <Area 
                      type="monotone" 
                      dataKey="income" 
                      stroke="#28a745" 
                      fill="rgba(40, 167, 69, 0.1)" 
                      name="Income"
                    />
                    <Area 
                      type="monotone" 
                      dataKey="outcome" 
                      stroke="#dc3545" 
                      fill="rgba(220, 53, 69, 0.1)" 
                      name="Expense"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </>
        );

      case "/reviews":
        return (
          <>
            {/* ⚠️ ADMIN REVIEW CREATION REMOVED */}
            {/* Reviews are now ONLY created by real customers through the OrderPage */}
            {/* Admins can only VIEW and MODERATE reviews below */}
            
            <div className="card">
              <div className="card-header">
                <h2>⭐ Review Management (View Only)</h2>
                <p style={{ fontSize: "12px", color: "#f56565", marginTop: "5px" }}>
                  💡 Tip: Reviews are now created only by real customers. Manual review creation has been disabled to ensure authenticity.
                </p>
              </div>
            </div>

            <div className="card">
              <div className="card-header">
                <h3>📝 All Reviews ({reviews.length})</h3>
              </div>
              {reviews.length === 0 ? (
                <p style={{ padding: "20px", textAlign: "center", color: "#718096" }}>No reviews yet</p>
              ) : (
                <div style={{ display: "grid", gap: "15px", marginTop: "15px" }}>
                  {reviews.map(review => {
                    const product = clothes.find(c => c._id === review.clothId);
                    return (
                      <div key={review._id} style={{ 
                        padding: "15px", 
                        border: "1px solid #eef2f7", 
                        borderRadius: "8px",
                        backgroundColor: review.isApproved ? "#f0fdf4" : "#fef2f2"
                      }}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "start" }}>
                          <div style={{ flex: 1 }}>
                            <h4 style={{ margin: "0 0 8px 0" }}>
                              {review.userName || "Anonymous Customer"}
                              <span style={{ marginLeft: "10px", fontSize: "12px", color: "#ffc107" }}>
                                {'⭐'.repeat(review.rating || 5)}
                              </span>
                              <span style={{ 
                                marginLeft: "10px", 
                                fontSize: "11px", 
                                padding: "2px 6px",
                                borderRadius: "4px",
                                backgroundColor: review.isApproved ? "#dcfce7" : "#fee2e2",
                                color: review.isApproved ? "#16a34a" : "#dc2626"
                              }}>
                                {review.isApproved ? "✓ Approved" : "⏳ Pending"}
                              </span>
                            </h4>
                            <p style={{ margin: "0 0 5px 0", fontSize: "13px", color: "#718096" }}>
                              <strong>Product:</strong> {product?.name || 'Unknown'}
                            </p>
                            <p style={{ margin: "0 0 5px 0", fontSize: "13px" }}>
                              {review.comment || review.reviewText || "No comment"}
                            </p>
                            <p style={{ margin: "5px 0 0 0", fontSize: "11px", color: "#a0aec0" }}>
                              {new Date(review.createdAt).toLocaleDateString()} • By Verified Customer
                            </p>
                          </div>
                          {/* ✅ Only view actions - no editing */}
                          <div style={{ marginLeft: "10px", fontSize: "12px" }}>
                            <p style={{ color: "#718096", margin: 0 }}>Created by customer</p>
                            <p style={{ color: "#a0aec0", margin: "3px 0 0 0" }}>Read-only view</p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="card">
              <div className="card-header">
                <h3>📊 Average Ratings</h3>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: "15px", marginTop: "15px" }}>
                {clothes.map(cloth => {
                  const clothReviews = reviews.filter(r => r.clothId === cloth._id);
                  const avgRating = clothReviews.length > 0 
                    ? (clothReviews.reduce((sum, r) => sum + r.rating, 0) / clothReviews.length).toFixed(1)
                    : 0;
                  return (
                    <div key={cloth._id} style={{ 
                      padding: "15px", 
                      border: "1px solid #eef2f7", 
                      borderRadius: "8px",
                      backgroundColor: "#f9fafb"
                    }}>
                      <h4 style={{ margin: "0 0 10px 0" }}>{cloth.name}</h4>
                      <p style={{ margin: "0 0 8px 0" }}>
                        <span style={{ fontSize: "18px", color: "#ffc107" }}>{'⭐'.repeat(Math.round(avgRating))}</span>
                        <span style={{ marginLeft: "10px", fontSize: "16px", fontWeight: "bold", color: "#667eea" }}>{avgRating}</span>
                      </p>
                      <p style={{ margin: "0", fontSize: "12px", color: "#718096" }}>
                        ({clothReviews.length} {clothReviews.length === 1 ? "review" : "reviews"})
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        );

      case "/admin-offers":
        return (
          <>
            {/* Offers Management */}
            <div className="card">
              <div className="card-header">
                <h2>{editingOfferId ? "Edit Offer" : "Create New Offer"}</h2>
                <button 
                  className="btn-primary" 
                  onClick={() => {
                    if (showOfferForm) resetOfferForm();
                    else setShowOfferForm(true);
                  }}
                >
                  <FiPlus /> {showOfferForm ? "Cancel" : "New Offer"}
                </button>
              </div>

              {showOfferForm && (
                <form onSubmit={handleOfferSubmit} className="admin-form">
                  <div className="form-grid">
                    <div className="form-group">
                      <label>Offer Title *</label>
                      <input
                        name="title"
                        placeholder="e.g., Summer Sale 2024"
                        value={offerForm.title}
                        onChange={handleOfferInputChange}
                        required
                      />
                    </div>

                    <div className="form-group" style={{ display: "flex", alignItems: "center", gap: "15px", justifyContent: "space-between" }}>
                      <label style={{ margin: 0 }}>Promo Code Required</label>
                      <button
                        type="button"
                        onClick={() => setOfferForm(prev => ({ ...prev, requiresPromoCode: !prev.requiresPromoCode }))}
                        style={{
                          padding: "8px 16px",
                          borderRadius: "20px",
                          border: "none",
                          background: offerForm.requiresPromoCode ? "#667eea" : "#e2e8f0",
                          color: offerForm.requiresPromoCode ? "#fff" : "#333",
                          cursor: "pointer",
                          fontWeight: "600",
                          fontSize: "14px",
                          transition: "all 0.3s",
                        }}
                      >
                        {offerForm.requiresPromoCode ? "✓ ON" : "OFF"}
                      </button>
                    </div>

                    {offerForm.requiresPromoCode && (
                      <div className="form-group">
                        <label>Promo Code *</label>
                        <input
                          name="promoCode"
                          placeholder="e.g., SUMMER20"
                          value={offerForm.promoCode}
                          onChange={handleOfferInputChange}
                          required={offerForm.requiresPromoCode}
                        />
                      </div>
                    )}

                    <div className="form-group full-width">
                      <label>Offer Type *</label>
                      <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginTop: "8px" }}>
                        {["SPECIFIC_ITEM", "ALL_ITEMS", "BUY_X_GET_Y", "THRESHOLD"].map(type => (
                          <button
                            key={type}
                            type="button"
                            onClick={() => handleOfferTypeChange(type)}
                            style={{
                              padding: "8px 16px",
                              borderRadius: "6px",
                              border: offerForm.offerType === type ? "2px solid #667eea" : "1px solid #ccc",
                              background: offerForm.offerType === type ? "#f0f4ff" : "#fff",
                              color: offerForm.offerType === type ? "#667eea" : "#333",
                              cursor: "pointer",
                              fontWeight: offerForm.offerType === type ? "600" : "400",
                            }}
                          >
                            {type.replace(/_/g, " ")}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Auto-show Products for SPECIFIC_ITEM offers */}
                    {offerForm.offerType === "SPECIFIC_ITEM" && (
                      <div className="form-group full-width" style={{ gridColumn: "1 / -1", borderTop: "2px solid #eef2f7", paddingTop: "20px", marginTop: "10px" }}>
                        <label style={{ fontSize: "14px", fontWeight: "600", marginBottom: "15px", display: "block" }}>
                          📦 Select Products to Apply Offer
                        </label>
                        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: "10px" }}>
                          {clothes.map(cloth => (
                            <div
                              key={cloth._id}
                              onClick={() => toggleProductSelection(cloth._id)}
                              style={{
                                padding: "10px",
                                border: selectedProducts.includes(cloth._id) ? "2px solid #667eea" : "1px solid #e2e8f0",
                                borderRadius: "8px",
                                cursor: "pointer",
                                background: selectedProducts.includes(cloth._id) ? "#f0f4ff" : "#fff",
                                textAlign: "center",
                                transition: "all 0.2s",
                                boxShadow: selectedProducts.includes(cloth._id) ? "0 2px 8px rgba(102, 126, 234, 0.15)" : "none",
                              }}
                            >
                              <img src={cloth.image} alt={cloth.name} style={{ width: "100%", height: "80px", objectFit: "cover", borderRadius: "4px", marginBottom: "5px" }} />
                              <p style={{ marginBottom: "5px", fontSize: "12px", fontWeight: "500" }}>{cloth.name}</p>
                              <p style={{ fontSize: "11px", color: "#7c3aed" }}>Rs. {cloth.price}</p>
                              {selectedProducts.includes(cloth._id) && (
                                <p style={{ fontSize: "10px", color: "#667eea", fontWeight: "600", marginTop: "5px" }}>✓ Selected</p>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="form-group">
                      <label>Discount Type *</label>
                      <select
                        name="discountType"
                        value={offerForm.discountType}
                        onChange={handleOfferInputChange}
                      >
                        <option value="PERCENTAGE">Percentage (%)</option>
                        <option value="FLAT">Flat Amount (Rs.)</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label>
                        {offerForm.discountType === "PERCENTAGE"
                          ? "Discount (%)"
                          : "Discount Amount (Rs.)"}
                        *
                      </label>
                      <input
                        name="discountValue"
                        type="number"
                        placeholder="0"
                        value={offerForm.discountValue}
                        onChange={handleOfferInputChange}
                        required
                      />
                    </div>

                    {offerForm.offerType === "BUY_X_GET_Y" && (
                      <>
                        <div className="form-group">
                          <label>Buy Quantity *</label>
                          <input
                            name="buyQuantity"
                            type="number"
                            placeholder="e.g., 2"
                            value={offerForm.buyQuantity}
                            onChange={handleOfferInputChange}
                            required
                          />
                        </div>
                        <div className="form-group">
                          <label>Get Quantity *</label>
                          <input
                            name="getQuantity"
                            type="number"
                            placeholder="e.g., 1"
                            value={offerForm.getQuantity}
                            onChange={handleOfferInputChange}
                            required
                          />
                        </div>
                      </>
                    )}

                    {offerForm.offerType === "THRESHOLD" && (
                      <div className="form-group">
                        <label>Minimum Cart Amount (Rs.) *</label>
                        <input
                          name="minimumAmount"
                          type="number"
                          placeholder="e.g., 5000"
                          value={offerForm.minimumAmount}
                          onChange={handleOfferInputChange}
                          required
                        />
                      </div>
                    )}

                    <div className="form-group full-width">
                      <label>Description</label>
                      <textarea
                        name="description"
                        placeholder="Offer details..."
                        value={offerForm.description}
                        onChange={handleOfferInputChange}
                        rows="3"
                      />
                    </div>

                    <div className="form-group">
                      <label>Expiry Date</label>
                      <input
                        name="expiryDate"
                        type="date"
                        value={offerForm.expiryDate}
                        onChange={handleOfferInputChange}
                      />
                    </div>

                    <div className="form-group" style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      <label>Active</label>
                      <input
                        name="isActive"
                        type="checkbox"
                        checked={offerForm.isActive}
                        onChange={handleOfferInputChange}
                      />
                    </div>
                  </div>

                  <div className="form-actions">
                    <button type="submit" className="btn-save">
                      {editingOfferId ? "Update Offer" : "Create Offer"}
                    </button>
                    <button
                      type="button"
                      className="btn-cancel"
                      onClick={resetOfferForm}
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Offers List */}
            <div className="card">
              <div className="card-header">
                <h3>Offers ({offers.length})</h3>
              </div>
              {offers.length === 0 ? (
                <p style={{ padding: "20px", textAlign: "center", color: "#718096" }}>
                  No offers created yet. Create one to get started!
                </p>
              ) : (
                <div className="products-table-container">
                  <table className="products-table">
                    <thead>
                      <tr>
                        <th>TITLE</th>
                        <th>TYPE</th>
                        <th>DISCOUNT</th>
                        <th>PROMO CODE</th>
                        <th>EXPIRES</th>
                        <th>STATUS</th>
                        <th>ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {offers.map(offer => (
                        <tr key={offer._id}>
                          <td><strong>{offer.title}</strong></td>
                          <td>{offer.offerType?.replace(/_/g, " ")}</td>
                          <td>
                            {offer.discountType === "PERCENTAGE"
                              ? `${offer.discountValue}%`
                              : `Rs. ${offer.discountValue}`}
                          </td>
                          <td>{offer.promoCode || "-"}</td>
                          <td>
                            {offer.expiryDate
                              ? new Date(offer.expiryDate).toLocaleDateString()
                              : "-"}
                          </td>
                          <td>
                            <span className={`status-badge ${offer.isActive ? 'active' : 'inactive'}`}
                              style={{
                                padding: "4px 8px",
                                borderRadius: "4px",
                                fontSize: "12px",
                                backgroundColor: offer.isActive ? "#dcfce7" : "#fee2e2",
                                color: offer.isActive ? "#166534" : "#991b1b",
                              }}
                            >
                              {offer.isActive ? "Active" : "Inactive"}
                            </span>
                          </td>
                          <td>
                            <div className="action-buttons">
                              <button onClick={() => handleOfferEdit(offer)} className="btn-edit">
                                <FiEdit />
                              </button>
                              <button onClick={() => handleOfferDelete(offer._id)} className="btn-delete">
                                <FiTrash2 />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        );

      default:
        return (
          <div className="card">
            <h2>Welcome to SWAG Admin</h2>
            <p>Select a section from the sidebar to get started.</p>
          </div>
        );
    }
  };

  return (
    <div className="admin-container">
      {/* Header */}
      <header className="admin-header">
        <div className="header-left">
          <button className="menu-toggle" onClick={() => setSidebarOpen(!sidebarOpen)}>
            <span></span>
            <span></span>
            <span></span>
          </button>
          <h1>SWAG <span className="admin-text">Admin</span></h1>
        </div>
        <div className="header-right">
          <button className="icon-btn">
            <FiBell />
            <span className="notification-badge">3</span>
          </button>
          <button className="icon-btn">
            <FiSettings />
          </button>
          <div className="user-profile">
            <div className="user-avatar-small">
              <FiUser />
            </div>
            <span>{user?.email || "Admin"}</span>
          </div>
        </div>
      </header>

      <div className="admin-content">
        {/* Sidebar */}
        <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
          <div className="sidebar-header">
            <h2><span className="logo-highlight">SWAG</span> Dashboard</h2>
          </div>
          <nav className="sidebar-nav">
            <ul>
              <li onClick={() => navigate("/dashboard")} className={location.pathname === "/dashboard" ? "active" : ""}>
                <FiHome /> Dashboard
              </li>
              <li onClick={() => navigate("/admin")} className={location.pathname === "/admin" ? "active" : ""}>
                <FiPackage /> Products
              </li>
              <li onClick={() => navigate("/orders")} className={location.pathname === "/orders" ? "active" : ""}>
                <FiShoppingCart /> Orders
              </li>
              <li onClick={() => navigate("/finance")} className={location.pathname === "/finance" ? "active" : ""}>
                <FiDollarSign /> Finance
              </li>
              <li onClick={() => navigate("/inventory")} className={location.pathname === "/inventory" ? "active" : ""}>
                <FiPackage /> Inventory
              </li>
              <li onClick={() => navigate("/reviews")} className={location.pathname === "/reviews" ? "active" : ""}>
                <FiStar /> Reviews
              </li>
              <li onClick={() => navigate("/admin-offers")} className={location.pathname === "/admin-offers" ? "active" : ""}>
                <FiTag /> Offers Management
              </li>
            </ul>
          </nav>
          <div className="sidebar-footer">
            <button className="logout-btn" onClick={() => { logout(); navigate("/auth"); }}>
              <FiLogOut /> Logout
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="admin-main">
          {renderContent()}
        </main>
      </div>
    </div>
  );
}

export default Admin;