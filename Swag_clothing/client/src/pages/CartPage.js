import React, { useEffect, useState } from "react";
import { useCart } from "../context/CartContext";
import { useNavigate } from "react-router-dom";
import { axiosInstance as axios } from "../context/AuthContext";

export default function CartPage() {
  const { items, updateItem, removeItem, clearCart } = useCart();
  const navigate = useNavigate();
  const [refreshedItems, setRefreshedItems] = useState(items);
  const [showOrderNote, setShowOrderNote] = useState(false);
  const [orderNote, setOrderNote] = useState("");

  const refreshCartStock = async () => {
    if (items.length === 0) {
      setRefreshedItems([]);
      return;
    }

    try {
      const updatedItems = await Promise.all(
        items.map(async (item) => {
          try {
            const response = await axios.get(`/clothes/${item.id}`);
            const product = response.data?.data || response.data;
            const liveStock = product?.stock ?? product?.quantity ?? item.stock ?? item.maxStock ?? 0;
            const discount = Number(product?.discount || 0);
            const originalPrice = Number(product?.price || item.price);
            const discountedPrice = discount > 0 ? originalPrice - (originalPrice * discount / 100) : originalPrice;
            return {
              ...item,
              price: discountedPrice,
              originalPrice: originalPrice,
              discount: discount,
              stock: liveStock,
              quantity: Math.min(item.quantity, liveStock || item.quantity),
              availableSizes: Array.isArray(product?.sizes) && product.sizes.length > 0 ? product.sizes : item.availableSizes,
            };
          } catch (err) {
            console.error(`Error fetching product ${item.id}:`, err);
            return item;
          }
        })
      );

      setRefreshedItems(updatedItems);
    } catch (err) {
      console.error("Error refreshing cart stock:", err);
      setRefreshedItems(items);
    }
  };

  // Fetch fresh stock data when the cart loads or changes
  useEffect(() => {
    refreshCartStock();
  }, [items]);

  // Refresh when the tab becomes active again or on a short interval
  useEffect(() => {
    const handleFocus = () => refreshCartStock();
    window.addEventListener("focus", handleFocus);

    const intervalId = window.setInterval(refreshCartStock, 15000);

    return () => {
      window.removeEventListener("focus", handleFocus);
      window.clearInterval(intervalId);
    };
  }, [items]);

  const total = refreshedItems.reduce((sum, it) => sum + it.price * it.quantity, 0);

  const getAvailableStock = (item) => {
    const stockValue = item?.stock ?? item?.maxStock ?? item?.quantity ?? 0;
    return Number.isFinite(Number(stockValue)) ? Number(stockValue) : 0;
  };

  const handleSizeChange = (itemIndex, newSize) => {
    const item = refreshedItems[itemIndex];
    const availableStock = getAvailableStock(item);
    const newQty = Math.min(item.quantity, availableStock || item.quantity);
    updateItem(itemIndex, { size: newSize, quantity: newQty });
  };

  return (
    <div className="min-h-screen bg-white px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1400px]">
        <h1 className="text-3xl font-extrabold italic tracking-wider text-center text-slate-900 uppercase mb-16">CART</h1>

        {refreshedItems.length === 0 ? (
          <div className="mt-12 text-center text-slate-500">
            <p className="mb-4">Your cart is currently empty.</p>
            <button
              onClick={() => navigate("/collection")}
              className="inline-flex items-center justify-center rounded-full bg-slate-950 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-slate-800 transition"
            >
              Continue Shopping
            </button>
          </div>
        ) : (
          <form className="mt-12 lg:grid lg:grid-cols-12 lg:items-start lg:gap-x-12 xl:gap-x-16">
            <section aria-labelledby="cart-heading" className="lg:col-span-7">
              <h2 id="cart-heading" className="sr-only">
                Items in your shopping cart
              </h2>

              <div className="hidden sm:grid sm:grid-cols-12 pb-4 text-xs font-bold text-slate-400 uppercase tracking-widest border-b border-slate-200 uppercase">
                <div className="col-span-6">Product</div>
                <div className="col-span-3 text-center">Quantity</div>
                <div className="col-span-3 lg:pl-10">Total</div>
              </div>

              <ul role="list" className="divide-y divide-slate-100 border-b border-slate-200">
                {refreshedItems.map((item, itemIndex) => {
                  const availableStock = getAvailableStock(item);
                  return (
                    <li key={itemIndex} className="flex py-6 sm:py-8 items-center">
                      <div className="shrink-0">
                        <img
                          src={item.image}
                          alt={item.name}
                          className="h-28 w-24 object-cover object-center bg-slate-50"
                        />
                      </div>

                      <div className="ml-4 flex flex-1 flex-col justify-center sm:ml-6">
                        <div className="relative sm:grid sm:grid-cols-12 sm:gap-x-6 h-full items-center">
                          {/* Product Info (Col 6) */}
                          <div className="sm:col-span-6 flex flex-col justify-center">
                            <p className="text-xs text-slate-400 uppercase tracking-wider mb-1">Carnage</p>
                            <h3 className="text-[15px] font-bold text-slate-900">
                              {item.name}
                            </h3>
                            <div className="mt-1 flex text-[13px] text-slate-400">
                              {item.availableSizes && item.availableSizes.length > 0 ? (
                                <select
                                  value={item.size}
                                  onChange={(e) => handleSizeChange(itemIndex, e.target.value)}
                                  className="bg-transparent text-slate-400 hover:text-slate-600 outline-none cursor-pointer"
                                >
                                  {item.availableSizes.map(size => (
                                    <option key={size} value={size}>
                                      Charcoal Grey / {size}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span>Charcoal Grey / {item.size}</span>
                              )}
                            </div>
                            <p className="mt-2 text-[13px] font-medium text-slate-500">LKR {Number(item.price).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}</p>
                            {item.discount && item.discount > 0 ? (
                              <p className="text-[11px] text-slate-400 line-through">LKR {Number(item.originalPrice || item.price).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}</p>
                            ) : null}
                          </div>

                          {/* Stepper (Col 3) */}
                          <div className="mt-4 sm:mt-0 sm:col-span-3 flex justify-center">
                            <div className="flex h-[36px] w-[95px] items-center justify-between border border-slate-200 bg-white shadow-sm rounded-none">
                              <button
                                type="button"
                                onClick={() => {
                                  const newQty = item.quantity - 1;
                                  if (newQty > 0) updateItem(itemIndex, { quantity: newQty });
                                }}
                                disabled={item.quantity <= 1}
                                className="flex h-full w-8 items-center justify-center text-lg text-black transition hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed bg-transparent border-0 ring-0 outline-none shadow-none"
                              >
                                −
                              </button>
                              <span className="flex-1 text-center text-[13px] font-bold text-slate-900">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  if (item.quantity < availableStock) {
                                    updateItem(itemIndex, { quantity: item.quantity + 1 });
                                  } else {
                                    alert(`Maximum available quantity is ${availableStock}`);
                                  }
                                }}
                                disabled={item.quantity >= availableStock}
                                className="flex h-full w-8 items-center justify-center text-lg text-black transition hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed bg-transparent border-0 ring-0 outline-none shadow-none"
                              >
                                +
                              </button>
                            </div>
                          </div>

                          {/* Total & Delete (Col 3) */}
                          <div className="mt-4 sm:mt-0 sm:col-span-3 flex items-center justify-between sm:pl-10">
                            <p className="text-[13px] font-bold text-slate-900">LKR {(item.price * item.quantity).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}</p>

                            <button
                              type="button"
                              onClick={() => removeItem(itemIndex)}
                              className="inline-flex text-slate-400 hover:text-slate-800 transition pl-4 bg-transparent border-0 ring-0 outline-none shadow-none"
                            >
                              <span className="sr-only">Remove</span>
                              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="3 6 5 6 21 6"></polyline>
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                              </svg>
                            </button>
                          </div>
                        </div>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </section>

            {/* Order summary */}
            <section
              aria-labelledby="summary-heading"
              className="mt-16 bg-[#fafafa] px-6 py-10 lg:col-span-5 lg:mt-0 lg:p-10"
            >
              <h2 id="summary-heading" className="text-xl font-extrabold italic text-slate-900 uppercase tracking-wide">
                Summary
              </h2>

              <div className="mt-6 mb-8">
                <p className="text-[13px] text-slate-950 mb-2.5">
                  {total > 15000 ? "You've unlocked FREE delivery!" : <>Spend <span className="font-bold">LKR {(15000 - total).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}</span> more for <strong>FREE delivery!</strong></>}
                </p>
                <div className="relative h-[2px] w-full bg-slate-200">
                  <div
                    className="absolute top-0 left-0 h-full bg-slate-950 transition-all duration-500"
                    style={{ width: `${Math.min((total / 15000) * 100, 100)}%` }}
                  ></div>
                </div>
              </div>

              <dl className="mt-6">
                <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                  <dt className="text-[13px] text-slate-500">Subtotal</dt>
                  <dd className="text-[13px] text-slate-500">
                    LKR {refreshedItems.reduce((sum, it) => sum + ((it.originalPrice || it.price) * it.quantity), 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")}
                  </dd>
                </div>

                <div className="flex items-center justify-between pt-6">
                  <div>
                    <dt className="text-lg font-bold text-slate-900">Total</dt>
                    <p className="text-[11px] text-slate-400 mt-0.5">Tax included. Shipping calculated at checkout.</p>
                  </div>
                  <dd className="text-lg font-bold text-slate-900">LKR {total.toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",")} LKR</dd>
                </div>
              </dl>

              <div className="pt-6 mt-6">
                {!showOrderNote ? (
                  <div onClick={() => setShowOrderNote(true)} className="flex items-center gap-2 text-[13px] text-slate-500 cursor-pointer hover:text-slate-900 transition">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>
                    Add order note
                  </div>
                ) : (
                  <div>
                    <label className="flex items-center gap-2 text-[13px] text-slate-900 mb-2 font-medium">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>
                      Add order note
                    </label>
                    <textarea
                      rows="3"
                      value={orderNote}
                      onChange={(e) => setOrderNote(e.target.value)}
                      className="w-full border border-slate-300 bg-white p-3 text-sm outline-none focus:border-slate-900 resize-none rounded-none"
                    ></textarea>
                    <button
                      type="button"
                      onClick={() => setShowOrderNote(false)}
                      className="mt-3 text-[11px] font-bold text-white bg-black px-6 py-2.5 uppercase tracking-widest rounded-none hover:bg-slate-800 transition"
                    >
                      Save
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-8">
                <button
                  type="button"
                  onClick={() => navigate("/payment-from-cart")}
                  className="w-full rounded-full bg-black px-4 py-4 text-[13px] font-bold tracking-widest text-white shadow-sm hover:bg-slate-900 transition focus:outline-none uppercase"
                >
                  Check out
                </button>
              </div>
            </section>
          </form>
        )}
      </div>
    </div>
  );
}
