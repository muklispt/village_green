import api from "./api";

/**
 * Marketing service — Offers & Coupons (Storefront + Admin)
 */

// ── Public / Customer ─────────────────────────────────────────────────────

export const getActiveOffers = async () => {
  const response = await api.get("/marketing/offers/active/");
  return response.data;
};

export const previewDiscounts = async ({ coupon_code = "", items } = {}) => {
  const payload = { coupon_code: coupon_code ? String(coupon_code).trim().toUpperCase() : "" };
  if (Array.isArray(items) && items.length > 0) {
    payload.items = items;
  }
  const response = await api.post("/marketing/preview/", payload);
  return response.data;
};

// ── Admin Offers ──────────────────────────────────────────────────────────

export const getAdminOffers = async (params = {}) => {
  const clean = {};
  if (params.search) clean.search = params.search;
  if (params.is_active === "true" || params.is_active === "false") {
    clean.is_active = params.is_active;
  }
  if (params.applicable_type) clean.applicable_type = params.applicable_type;
  if (params.page) clean.page = params.page;
  const response = await api.get("/admin/offers/", { params: clean });
  return response.data;
};

export const createAdminOffer = async (payload) => {
  const response = await api.post("/admin/offers/", payload);
  return response.data;
};

export const updateAdminOffer = async (id, payload) => {
  const response = await api.patch(`/admin/offers/${id}/`, payload);
  return response.data;
};

export const deleteAdminOffer = async (id) => {
  const response = await api.delete(`/admin/offers/${id}/`);
  return response.data;
};

// ── Admin Coupons ─────────────────────────────────────────────────────────

export const getAdminCoupons = async (params = {}) => {
  const clean = {};
  if (params.search) clean.search = params.search;
  if (params.is_active === "true" || params.is_active === "false") {
    clean.is_active = params.is_active;
  }
  if (params.page) clean.page = params.page;
  const response = await api.get("/admin/coupons/", { params: clean });
  return response.data;
};

export const createAdminCoupon = async (payload) => {
  const response = await api.post("/admin/coupons/", payload);
  return response.data;
};

export const updateAdminCoupon = async (id, payload) => {
  const response = await api.patch(`/admin/coupons/${id}/`, payload);
  return response.data;
};

export const deleteAdminCoupon = async (id) => {
  const response = await api.delete(`/admin/coupons/${id}/`);
  return response.data;
};

export const getCouponUsages = async (id, page = 1) => {
  const response = await api.get(`/admin/coupons/${id}/usages/`, { params: { page } });
  return response.data;
};

export default {
  getActiveOffers,
  previewDiscounts,
  getAdminOffers,
  createAdminOffer,
  updateAdminOffer,
  deleteAdminOffer,
  getAdminCoupons,
  createAdminCoupon,
  updateAdminCoupon,
  deleteAdminCoupon,
  getCouponUsages,
};
