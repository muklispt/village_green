import api from "./api";

/**
 * Marketing service — Offers & Coupons (Storefront + Admin)
 */

// ── Public / Customer ─────────────────────────────────────────────────────

export const getActiveOffers = async () => {
  const response = await api.get("/marketing/offers/active/");
  return response.data;
};

/**
 * Computes the single best matching active offer for a product (or specific price).
 * Returns null when no live offer applies.
 */
export const getBestOfferForProduct = (product, offers, overridePrice = null) => {
  if (!product || !Array.isArray(offers) || offers.length === 0) return null;
  const prodId = String(product.id);
  const catId = String(
    typeof product.product_category === "object"
      ? product.product_category?.id ?? ""
      : product.product_category ?? ""
  );
  const basePrice =
    overridePrice !== null && overridePrice !== undefined
      ? parseFloat(overridePrice) || 0
      : parseFloat(product.price) || 0;
  if (basePrice <= 0) return null;

  let best = null;
  let bestSaving = 0;

  for (const offer of offers) {
    let matches = false;
    if (offer.applicable_type === "all_products") {
      matches = true;
    } else if (offer.applicable_type === "specific_products") {
      matches = Array.isArray(offer.product_ids) && offer.product_ids.includes(prodId);
    } else if (offer.applicable_type === "categories") {
      matches = Array.isArray(offer.category_ids) && offer.category_ids.includes(catId);
    }
    if (!matches) continue;

    const val = parseFloat(offer.discount_value) || 0;
    let saving = offer.discount_type === "percentage" ? (basePrice * val) / 100 : val;
    if (offer.maximum_discount != null) {
      const cap = parseFloat(offer.maximum_discount);
      if (!Number.isNaN(cap) && cap > 0) saving = Math.min(saving, cap);
    }
    saving = Math.min(saving, basePrice);

    if (saving > bestSaving) {
      bestSaving = saving;
      best = {
        ...offer,
        saving,
        discountedPrice: Math.max(0, basePrice - saving),
        badgeText:
          offer.discount_type === "percentage"
            ? `${Number(val).toString()}% OFF`
            : `₹${Number(val).toString()} OFF`,
      };
    }
  }
  return best;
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
