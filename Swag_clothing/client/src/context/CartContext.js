import React, { createContext, useState, useContext } from "react";

const CartContext = createContext();

export function CartProvider({ children }) {
  const [items, setItems] = useState([]);

  const addItem = (cloth, size, qty, color = "", maxStock = 999) => {
    setItems(prev => {
      const existing = prev.find(it => it.id === cloth._id && it.size === size && it.color === color);
      const discount = Number(cloth.discount || 0);
      const originalPrice = Number(cloth.price || 0);
      const discountedPrice = discount > 0 ? originalPrice - (originalPrice * discount / 100) : originalPrice;
      
      if (existing) {
        return prev.map(it =>
          it.id === cloth._id && it.size === size && it.color === color
            ? { ...it, quantity: it.quantity + qty, maxStock, discount, originalPrice, price: discountedPrice }
            : it
        );
      }
      return [
        ...prev,
        {
          id: cloth._id,
          name: cloth.name,
          price: discountedPrice,
          originalPrice: originalPrice,
          discount: discount,
          image: cloth.image,
          size,
          color,
          colorOptions: Array.isArray(cloth.colors) ? cloth.colors : [],
          availableSizes: Array.isArray(cloth.sizes) ? cloth.sizes : [size],
          variants: Array.isArray(cloth.variants) ? cloth.variants : [],
          quantity: qty,
          maxStock: maxStock,
        },
      ];
    });
  };

  const updateItem = (index, newValues) => {
    setItems(prev => prev.map((it, i) => (i === index ? { ...it, ...newValues } : it)));
  };

  const removeItem = index => {
    setItems(prev => prev.filter((_, i) => i !== index));
  };

  const clearCart = () => setItems([]);

  return (
    <CartContext.Provider value={{ items, addItem, updateItem, removeItem, clearCart }}>
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
