import React, { useState } from "react";
import { useCart } from "../context/CartContext";
import { axiosInstance as axios, useAuth } from "../context/AuthContext";
import { useNavigate } from "react-router-dom";
import jsPDF from "jspdf";

export default function PaymentFromCart() {
  const { items, clearCart } = useCart();
  const { user } = useAuth();
  const navigate = useNavigate();
  
  // Calculate total (price is already discounted in CartContext)
  const total = items.reduce((sum, it) => {
    const price = Number(it.price || 0);
    return sum + (price * it.quantity);
  }, 0);
  
  const [latestReceiptData, setLatestReceiptData] = useState(null);

  const [form, setForm] = useState({
    name: "",
    phone: "",
    address: "",
    countryCode: ""
  });

  const [showCardForm, setShowCardForm] = useState(false);
  const [card, setCard] = useState({
    number: "",
    holder: "",
    expiry: "",
    cvc: ""
  });

  const handleFormChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleCardChange = (e) => {
    setCard({ ...card, [e.target.name]: e.target.value });
  };

  const maskCardNumber = (cardNumber = "") => {
    const digits = String(cardNumber).replace(/\D/g, "");
    if (digits.length < 4) return "****";
    return `**** **** **** ${digits.slice(-4)}`;
  };

  const loadImageAsDataUrl = async (src) => {
    const response = await fetch(src);
    const blob = await response.blob();
    return await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  const downloadReceiptPDF = async (receipt) => {
    const pdf = new jsPDF("p", "mm", "a4");
    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 15;
    let y = 18;

    const colors = {
      header: [17, 24, 39],
      primary: [59, 130, 246],
      text: [30, 41, 59],
      muted: [100, 116, 139],
      border: [226, 232, 240],
      light: [248, 250, 252],
      paid: [22, 163, 74],
    };

    pdf.setFillColor(...colors.header);
    pdf.rect(0, 0, pageWidth, 34, "F");

    let logoDataUrl = null;
    try {
      logoDataUrl = await loadImageAsDataUrl(`${window.location.origin}/logo192.png`);
    } catch (err) {
      console.warn("Could not load logo for receipt PDF", err);
    }

    if (logoDataUrl) {
      pdf.addImage(logoDataUrl, "PNG", margin, 7, 16, 16);
    } else {
      pdf.setFillColor(...colors.primary);
      pdf.roundedRect(margin, 7, 16, 16, 2, 2, "F");
      pdf.setTextColor(255, 255, 255);
      pdf.setFont("times", "bold");
      pdf.setFontSize(8);
      pdf.text("SWAG", margin + 2, 16);
    }

    pdf.setTextColor(255, 255, 255);
    pdf.setFont("times", "bolditalic");
    pdf.setFontSize(18);
    pdf.text("SWAG CLOTHING", margin + 20, 14);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.text("Premium Fashion Payment Receipt", margin + 20, 20);
    pdf.text("www.swagclothing.com", margin + 20, 25);

    pdf.setFillColor(255, 255, 255);
    pdf.roundedRect(pageWidth - margin - 34, 8, 14, 7, 1.5, 1.5, "F");
    pdf.roundedRect(pageWidth - margin - 18, 8, 14, 7, 1.5, 1.5, "F");
    pdf.setTextColor(...colors.header);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7);
    pdf.text("VISA", pageWidth - margin - 30.5, 12.7);
    pdf.text("MC", pageWidth - margin - 13.5, 12.7);

    y = 42;

    pdf.setFillColor(...colors.light);
    pdf.roundedRect(margin, y, pageWidth - margin * 2, 22, 2, 2, "F");
    pdf.setDrawColor(...colors.border);
    pdf.roundedRect(margin, y, pageWidth - margin * 2, 22, 2, 2);

    const leftCol = margin + 4;
    const rightCol = pageWidth / 2 + 8;

    pdf.setTextColor(...colors.text);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(9);
    pdf.text("Receipt ID", leftCol, y + 6);
    pdf.text("Order ID", leftCol, y + 11);
    pdf.text("Invoice", leftCol, y + 16);
    pdf.text("Date", rightCol, y + 6);
    pdf.text("Payment", rightCol, y + 11);
    pdf.text("Card", rightCol, y + 16);

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.text(String(receipt.receiptId || "N/A"), leftCol + 22, y + 6);
    pdf.text(String(receipt.orderId || "N/A"), leftCol + 22, y + 11);
    pdf.text(String(receipt.invoiceNumber || "N/A"), leftCol + 22, y + 16);
    pdf.text(String(receipt.createdAt || "N/A"), rightCol + 20, y + 6);
    pdf.setTextColor(...colors.paid);
    pdf.setFont("helvetica", "bold");
    pdf.text(`${receipt.paymentMethod || "Card"} (${receipt.paymentStatus || "Paid"})`, rightCol + 20, y + 11);
    pdf.setTextColor(...colors.text);
    pdf.setFont("helvetica", "normal");
    pdf.text(String(receipt.maskedCardNumber || "N/A"), rightCol + 20, y + 16);

    y += 30;

    pdf.setFont("times", "bolditalic");
    pdf.setFontSize(12);
    pdf.setTextColor(...colors.text);
    pdf.text("Customer Information", margin, y);
    y += 5;

    pdf.setFillColor(255, 255, 255);
    pdf.setDrawColor(...colors.border);
    pdf.roundedRect(margin, y, pageWidth - margin * 2, 18, 2, 2);

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(9);
    pdf.text(`Name: ${receipt.customer.name}`, margin + 4, y + 5);
    pdf.text(`Phone: ${receipt.customer.phone}`, margin + 4, y + 10);
    const addressLines = pdf.splitTextToSize(`Address: ${receipt.customer.address}`, pageWidth - margin * 2 - 8);
    pdf.text(addressLines, margin + 4, y + 15);

    y += 24;

    pdf.setFont("times", "bolditalic");
    pdf.setFontSize(12);
    pdf.text("Purchased Items", margin, y);
    y += 6;

    pdf.setFillColor(...colors.light);
    pdf.rect(margin, y, pageWidth - margin * 2, 7, "F");
    pdf.setDrawColor(...colors.border);
    pdf.rect(margin, y, pageWidth - margin * 2, 7);
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(8);
    pdf.text("Item", margin + 2, y + 4.8);
    pdf.text("Qty", pageWidth - 68, y + 4.8);
    pdf.text("Unit", pageWidth - 50, y + 4.8);
    pdf.text("Total", pageWidth - 28, y + 4.8);
    y += 9;

    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    receipt.items.forEach((item) => {
      if (y > pageHeight - 35) {
        pdf.addPage();
        y = 20;
      }
      const itemLabel = `${item.name}${item.size ? ` | ${item.size}` : ""}`;
      const itemDiscount = Number(item.discount || 0);
      const itemPrice = Number(item.price || 0);
      const discountedPrice = itemDiscount > 0 ? itemPrice - (itemPrice * itemDiscount / 100) : itemPrice;
      pdf.setDrawColor(...colors.border);
      pdf.line(margin, y + 1.5, pageWidth - margin, y + 1.5);
      pdf.text(itemLabel.substring(0, 55), margin + 2, y);
      pdf.text(String(item.quantity), pageWidth - 67, y);
      pdf.text(`Rs ${discountedPrice.toFixed(2)}`, pageWidth - 53, y);
      pdf.text(`Rs ${(discountedPrice * Number(item.quantity)).toFixed(2)}`, pageWidth - 31, y);
      y += 5;
    });

    y += 6;
    pdf.setDrawColor(...colors.border);
    pdf.line(margin, y, pageWidth - margin, y);
    y += 6;
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(12);
    pdf.setTextColor(...colors.header);
    pdf.text(`Total Paid: Rs ${Number(receipt.total).toFixed(2)}`, pageWidth - margin, y, { align: "right" });

    y += 8;
    pdf.setFont("helvetica", "italic");
    pdf.setFontSize(8);
    pdf.setTextColor(...colors.muted);
    pdf.text("Thank you for shopping with SWAG CLOTHING.", margin, y);
    pdf.text("This is a system-generated receipt.", pageWidth - margin, y, { align: "right" });

    pdf.save(`${receipt.receiptId}.pdf`);
  };

  const submitOrder = async (paymentMethod, paymentStatus) => {
    if (!user) {
      navigate("/auth");
      return;
    }

    if (!form.name || !form.phone || !form.address || !form.countryCode) {
      alert("Please fill in all delivery details");
      return;
    }

    const orderData = {
      userInfo: form,
      items,
      paymentMethod,
      paymentStatus,
    };

    try {
      const response = await axios.post("/orders", orderData);
      const createdOrder = response?.data?.data;
      clearCart();
      return createdOrder;
    } catch (err) {
      console.error("Submit Error:", err);
      alert(err.response?.data?.message || "Failed to place order");
      return null;
    }
  };

  const handlePayOnline = async () => {
    if (!card.number || !card.holder || !card.expiry || !card.cvc) {
      alert("Please fill in all card details");
      return;
    }
    const createdOrder = await submitOrder("Online", "Paid");
    if (!createdOrder) return;

    const receipt = {
      receiptId: `SWAG-REC-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${Math.floor(1000 + Math.random() * 9000)}`,
      orderId: createdOrder.orderId,
      invoiceNumber: createdOrder.invoiceNumber,
      createdAt: new Date().toLocaleString(),
      paymentMethod: "Card Payment",
      paymentStatus: "Paid",
      maskedCardNumber: maskCardNumber(card.number),
      customer: {
        name: form.name,
        phone: `${form.countryCode} ${form.phone}`,
        address: form.address,
      },
      items: [...items],
      total,
    };

    setLatestReceiptData(receipt);
    await downloadReceiptPDF(receipt);

    const confirmed = window.confirm(
      `Payment successful and receipt downloaded.\n\nOrder ID: ${createdOrder.orderId || "N/A"}\n\nClick OK to go to homepage.`
    );
    if (confirmed) {
      navigate("/");
    }
  };

  const handlePayOnShop = async () => {
    const createdOrder = await submitOrder("COD", "Pending");
    if (!createdOrder) return;

    const confirmed = window.confirm(
      `Order placed successfully with payment: Pending.\n\nOrder ID: ${createdOrder.orderId || "N/A"}\n\nClick OK to go to homepage.`
    );
    if (confirmed) {
      navigate("/");
    }
  };

  return (
    <div style={container}>
      <h2 style={heading}>Delivery Details</h2>

      <input name="name" placeholder="Name" value={form.name} onChange={handleFormChange} style={inputStyle} />
      <input name="phone" placeholder="Phone Number" value={form.phone} onChange={handleFormChange} style={inputStyle} />
      <input name="address" placeholder="Address" value={form.address} onChange={handleFormChange} style={inputStyle} />
      <input name="countryCode" placeholder="Country Code" value={form.countryCode} onChange={handleFormChange} style={inputStyle} />

      {/* ATM Style Card Summary */}
      <div style={atmCard}>
        <div style={atmCardHeader}>
          <span style={{ fontWeight: "bold" }}>Swag</span>
          <span>{new Date().toLocaleDateString()}</span>
        </div>
        <div style={atmCardContent}>
          <div>
            <h3 style={{ margin: 0 }}>Total: Rs. {total.toFixed(2)}</h3>
            <ul style={{ margin: "0.5rem 0", paddingLeft: 20 }}>
              {items.map((item, i) => (
                <li key={i}>
                  {item.name} × {item.quantity}{item.color ? ` · ${item.color}` : ""}{item.size ? ` · ${item.size}` : ""}
                </li>
              ))}
            </ul>
          </div>
          <div style={{ fontSize: "0.9rem", color: "#333" }}>Secure Payment Guaranteed</div>
        </div>
      </div>

      {/* Payment Options */}
      <div style={paymentOptionsContainer}>
        <h3 style={{ marginBottom: "1rem", textAlign: "center" }}>Select Payment Method</h3>
        <div style={paymentMethodsGrid}>
          {/* Card Payment Option */}
          <div 
            onClick={() => setShowCardForm(true)}
            style={paymentMethodCard}
            onMouseEnter={(e) => e.target.style.boxShadow = "0 8px 16px rgba(0, 123, 255, 0.3)"}
            onMouseLeave={(e) => e.target.style.boxShadow = "0 2px 8px rgba(0, 0, 0, 0.1)"}
          >
            <div style={{ fontSize: "2.5rem", marginBottom: "0.5rem" }}>💳</div>
            <h4 style={{ margin: "0.5rem 0", fontSize: "1rem", fontWeight: "bold" }}>Card Payment</h4>
            <p style={{ margin: "0.3rem 0", fontSize: "0.85rem", color: "#666" }}>Credit/Debit Card</p>
            <button onClick={() => setShowCardForm(true)} style={methodButtonStyle}>Select</button>
          </div>
          
          {/* COD Payment Option */}
          <div 
            onClick={handlePayOnShop}
            style={paymentMethodCard}
            onMouseEnter={(e) => e.target.style.boxShadow = "0 8px 16px rgba(40, 167, 69, 0.3)"}
            onMouseLeave={(e) => e.target.style.boxShadow = "0 2px 8px rgba(0, 0, 0, 0.1)"}
          >
            <div style={{ fontSize: "2.5rem", marginBottom: "0.5rem" }}>💵</div>
            <h4 style={{ margin: "0.5rem 0", fontSize: "1rem", fontWeight: "bold" }}>Cash on Delivery</h4>
            <p style={{ margin: "0.3rem 0", fontSize: "0.85rem", color: "#666" }}>Pay at Checkout</p>
            <button onClick={handlePayOnShop} style={{ ...methodButtonStyle, backgroundColor: "#28a745" }}>Select</button>
          </div>
        </div>
      </div>

      {showCardForm && (
        <div style={cardFormStyle}>
          <h3>Card Payment</h3>
          <input name="number" placeholder="Card Number" value={card.number} onChange={handleCardChange} style={inputStyle} />
          <input name="holder" placeholder="Cardholder Name" value={card.holder} onChange={handleCardChange} style={inputStyle} />
          <input name="expiry" placeholder="Expiry Date (MM/YY)" value={card.expiry} onChange={handleCardChange} style={inputStyle} />
          <input name="cvc" placeholder="CVC" value={card.cvc} onChange={handleCardChange} style={inputStyle} />
          <button onClick={handlePayOnline} style={payBtn}>Pay Now</button>
          {latestReceiptData && (
            <button onClick={() => downloadReceiptPDF(latestReceiptData)} style={{ ...buttonStyle, marginLeft: 10, backgroundColor: "#4f46e5" }}>
              Download Receipt Again
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// === Styles ===
const container = {
  maxWidth: 700,
  margin: "3rem auto",
  padding: "1.5rem",
  fontFamily: "'Segoe UI', sans-serif",
  backgroundColor: "#fff"
};

const heading = {
  textAlign: "center",
  marginBottom: "1.5rem"
};

const inputStyle = {
  width: "100%",
  marginBottom: "0.8rem",
  padding: "0.6rem",
  fontSize: "1rem",
  borderRadius: "6px",
  border: "1px solid #ccc"
};

const buttonStyle = {
  padding: "0.6rem 1.2rem",
  fontSize: "1rem",
  backgroundColor: "#007bff",
  color: "#fff",
  border: "none",
  borderRadius: "6px",
  cursor: "pointer"
};

const cardFormStyle = {
  marginTop: "2rem",
  padding: "1rem",
  border: "1px solid #ddd",
  borderRadius: "8px",
  backgroundColor: "#f9f9f9"
};

const payBtn = {
  ...buttonStyle,
  backgroundColor: "#28a745",
  marginTop: "1rem"
};

const atmCard = {
  background: "linear-gradient(145deg, #FFD700, #f1c40f)",
  padding: "1.5rem",
  borderRadius: "15px",
  color: "#000",
  boxShadow: "0 5px 15px rgba(0,0,0,0.2)",
  marginTop: "2rem"
};

const atmCardHeader = {
  display: "flex",
  justifyContent: "space-between",
  marginBottom: "1rem",
  fontSize: "1rem"
};

const atmCardContent = {
  display: "flex",
  flexDirection: "column",
  gap: "0.5rem"
};

const paymentOptionsContainer = {
  marginTop: "2rem",
  marginBottom: "2rem",
  padding: "1.5rem",
  backgroundColor: "#f5f5f5",
  borderRadius: "10px"
};

const paymentMethodsGrid = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
  gap: "1.5rem",
  marginTop: "1rem"
};

const paymentMethodCard = {
  padding: "1.5rem",
  backgroundColor: "#fff",
  border: "2px solid #e0e0e0",
  borderRadius: "10px",
  cursor: "pointer",
  textAlign: "center",
  transition: "all 0.3s ease",
  boxShadow: "0 2px 8px rgba(0, 0, 0, 0.1)"
};

const methodButtonStyle = {
  marginTop: "1rem",
  padding: "0.6rem 1.2rem",
  fontSize: "0.9rem",
  backgroundColor: "#007bff",
  color: "#fff",
  border: "none",
  borderRadius: "6px",
  cursor: "pointer",
  fontWeight: "bold",
  transition: "background-color 0.3s ease"
};
