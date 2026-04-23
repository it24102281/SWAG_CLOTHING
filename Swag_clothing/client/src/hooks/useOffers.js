// hooks/useOffers.js
// MVC Layer: Model (React) – Encapsulates all Offers state and API calls

import { useState, useCallback } from "react";
import { axiosInstance as axios } from "../context/AuthContext";

const API = "/offers";

const useOffers = () => {
  const [offers, setOffers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState(null);
  const [promoResult, setPromoResult] = useState(null);

  const fetchOffers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axios.get(API);
      setOffers(res.data);
    } catch (err) {
      console.error("Failed to fetch offers", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const createOffer = async (data) => {
    const res = await axios.post(API, data);
    await fetchOffers();
    return res.data;
  };

  const updateOffer = async (id, data) => {
    const res = await axios.put(`${API}/${id}`, data);
    await fetchOffers();
    return res.data;
  };

  const deleteOffer = async (id) => {
    await axios.delete(`${API}/${id}`);
    await fetchOffers();
  };

  /**
   * Validate promo code at checkout
   * Returns: { valid, offer, discountAmount, finalTotal }
   */
  const validatePromo = async (promoCode, cartTotal) => {
    const res = await axios.post(`${API}/validate-promo`, { promoCode, cartTotal });
    setPromoResult(res.data);
    return res.data;
  };

  const fetchReport = async () => {
    const res = await axios.get(`${API}/report`);
    setReport(res.data);
    return res.data;
  };

  return {
    offers,
    loading,
    report,
    promoResult,
    fetchOffers,
    createOffer,
    updateOffer,
    deleteOffer,
    validatePromo,
    fetchReport,
  };
};

export default useOffers;
