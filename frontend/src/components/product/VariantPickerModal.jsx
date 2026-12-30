import { useState, useEffect } from "react";
import { X, Check, ShoppingCart, Loader2, AlertCircle } from "lucide-react";
import {
  getProductVariants,
  resolveImageUrl,
  formatVariantLabel,
  calculateDiscount,
} from "../../services/productService";
import useCart from "../../context/CartContext";
import { getBestOfferForProduct } from "../../services/marketingService";

/**
 * Reusable modal allowing shoppers to pick a product variant (pack size)
 * and quantity before adding to the shopping basket from cards (e.g. Home page).
 */
export default function VariantPickerModal({ product, offers = [], onClose }) {
  const { addToCart } = useCart();
  const [variants, setVariants] = useState(
    Array.isArray(product?.variants) ? product.variants : []
  );
  const [loading, setLoading] = useState(
    !(Array.isArray(product?.variants) && product.variants.length > 0)
  );
  const [error, setError] = useState("");
  const [selectedVariant, setSelectedVariant] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    let active = true;
    if (!product?.id) return;

    const pickDefault = (list) => {
      const inStock = list.find(
        (v) => (v.stock_quantity || 0) > 0 && v.is_active !== false
      );
      setSelectedVariant(inStock || list[0] || null);
    };

    if (Array.isArray(product.variants) && product.variants.length > 0) {
      pickDefault(product.variants);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    getProductVariants(product.id)
      .then((list) => {
        if (!active) return;
        const arr = Array.isArray(list) ? list : list?.results || [];
        setVariants(arr);
        pickDefault(arr);
      })
      .catch(() => {
        if (active) setError("Could not load size options. Please try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [product]);

  if (!product) return null;

  const rawImage =
    product.primary_image ||
    (Array.isArray(product.images) && product.images.length > 0
      ? typeof product.images[0] === "string"
        ? product.images[0]
        : product.images[0]?.image || product.images[0]?.url
      : null) ||
    product.product_img;

  const imageUrl = resolveImageUrl(rawImage);
  const maxStock = Math.max(1, Number(selectedVariant?.stock_quantity) || 1);
  const isSelectedInStock =
    selectedVariant &&
    (selectedVariant.stock_quantity || 0) > 0 &&
    selectedVariant.is_active !== false;

  const baseUnitPrice = selectedVariant ? parseFloat(selectedVariant.price) || 0 : 0;
  const selectedOffer = selectedVariant
    ? getBestOfferForProduct(product, offers, baseUnitPrice)
    : null;
  const effectiveUnitPrice = selectedOffer ? selectedOffer.discountedPrice : baseUnitPrice;
  const totalPrice = (effectiveUnitPrice * quantity).toFixed(2);

  const handleConfirmAdd = async () => {
    if (!selectedVariant || !isSelectedInStock || adding) return;
    setAdding(true);
    try {
      await addToCart(product, quantity, selectedVariant);
      onClose();
    } finally {
      setAdding(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(15, 25, 18, 0.55)",
        backdropFilter: "blur(3px)",
        zIndex: 1200,
        display: "grid",
        placeItems: "center",
        padding: "16px",
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Select size for ${product.name}`}
        style={{
          backgroundColor: "#ffffff",
          borderRadius: "16px",
          width: "100%",
          maxWidth: "460px",
          maxHeight: "90vh",
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          boxShadow: "0 24px 60px rgba(0, 0, 0, 0.25)",
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: "16px 20px",
            borderBottom: "1px solid #e5ece3",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "12px", minWidth: 0 }}>
            <img
              src={imageUrl}
              alt={product.name}
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "10px",
                objectFit: "cover",
                flexShrink: 0,
                border: "1px solid #e5ece3",
              }}
            />
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: "11px", fontWeight: 700, color: "#156930", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                Choose Pack Size
              </div>
              <h3
                style={{
                  margin: 0,
                  fontSize: "15.5px",
                  fontWeight: 700,
                  color: "#111c14",
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                }}
              >
                {product.name}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close variant picker"
            style={{
              width: "32px",
              height: "32px",
              borderRadius: "8px",
              border: "1px solid #e2e8e0",
              background: "#fff",
              color: "#4f5f53",
              display: "grid",
              placeItems: "center",
              cursor: "pointer",
              flexShrink: 0,
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: "18px 20px", overflowY: "auto", display: "flex", flexDirection: "column", gap: "16px" }}>
          {loading ? (
            <div style={{ padding: "28px 0", textAlign: "center", color: "#5b6b5f", fontSize: "13.5px" }}>
              <Loader2 size={20} className="gv-spin" style={{ verticalAlign: "middle", marginRight: "8px", color: "#156930" }} />
              Loading pack options...
            </div>
          ) : error ? (
            <div style={{ padding: "14px", borderRadius: "10px", background: "#fef2f2", color: "#b91c1c", fontSize: "13px", display: "flex", alignItems: "center", gap: "8px" }}>
              <AlertCircle size={16} /> {error}
            </div>
          ) : variants.length === 0 ? (
            <p style={{ margin: 0, color: "#5b6b5f", fontSize: "13.5px", textAlign: "center" }}>
              No size options available for this product.
            </p>
          ) : (
            <>
              <div style={{ display: "flex", flexDirection: "column", gap: "8px" }} role="radiogroup" aria-label="Pack size options">
                {variants.map((v) => {
                  const isSelected = selectedVariant?.id === v.id;
                  const inStock = (v.stock_quantity || 0) > 0 && v.is_active !== false;
                  const priceNum = parseFloat(v.price) || 0;
                  const mrpNum = v.mrp ? parseFloat(v.mrp) : null;
                  const variantOffer = getBestOfferForProduct(product, offers, priceNum);
                  const displayNum = variantOffer ? variantOffer.discountedPrice : priceNum;
                  const strikeNum = variantOffer
                    ? priceNum
                    : mrpNum && mrpNum > priceNum
                      ? mrpNum
                      : null;
                  const discount = variantOffer
                    ? null
                    : calculateDiscount(priceNum, mrpNum);
                  return (
                    <button
                      key={v.id}
                      type="button"
                      role="radio"
                      aria-checked={isSelected}
                      disabled={!inStock}
                      onClick={() => {
                        setSelectedVariant(v);
                        setQuantity(1);
                      }}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "12px",
                        width: "100%",
                        padding: "12px 14px",
                        borderRadius: "10px",
                        border: isSelected ? "1.5px solid #156930" : "1.5px solid #dfe7dd",
                        backgroundColor: isSelected ? "#eef7ef" : "#fbfdf9",
                        opacity: inStock ? 1 : 0.55,
                        cursor: inStock ? "pointer" : "not-allowed",
                        textAlign: "left",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <span
                          style={{
                            width: "18px",
                            height: "18px",
                            borderRadius: "50%",
                            border: isSelected ? "none" : "1.5px solid #9db0a0",
                            backgroundColor: isSelected ? "#156930" : "transparent",
                            color: "#fff",
                            display: "grid",
                            placeItems: "center",
                            flexShrink: 0,
                          }}
                        >
                          {isSelected && <Check size={11} strokeWidth={3} />}
                        </span>
                        <div>
                          <div style={{ fontSize: "14px", fontWeight: 700, color: "#111c14" }}>
                            {formatVariantLabel(v)}
                          </div>
                          <div style={{ fontSize: "11.5px", color: inStock ? "#156930" : "#b91c1c", fontWeight: 600 }}>
                            {inStock ? `${v.stock_quantity} left in stock` : "Out of stock"}
                          </div>
                        </div>
                      </div>

                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontSize: "15px", fontWeight: 800, color: variantOffer ? "#156930" : "#111c14" }}>
                          ₹{displayNum.toFixed(2)}
                        </div>
                        {strikeNum && strikeNum > displayNum && (
                          <div style={{ fontSize: "11.5px", color: "#6b7a6f" }}>
                            <s>₹{strikeNum.toFixed(2)}</s>{" "}
                            {variantOffer ? (
                              <span style={{ color: "#b91c1c", fontWeight: 700 }}>
                                {variantOffer.badgeText}
                              </span>
                            ) : discount > 0 ? (
                              <span style={{ color: "#b91c1c", fontWeight: 700 }}>
                                {discount}% OFF
                              </span>
                            ) : null}
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Quantity Stepper */}
              {isSelectedInStock && (
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    paddingTop: "8px",
                    borderTop: "1px solid #edf2ec",
                  }}
                >
                  <span style={{ fontSize: "13px", fontWeight: 700, color: "#142318" }}>
                    Quantity
                  </span>
                  <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", border: "1px solid #d5e0d3", borderRadius: "8px", padding: "2px 6px" }}>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      disabled={quantity <= 1}
                      style={{ width: "28px", height: "28px", border: "none", background: "transparent", fontSize: "16px", fontWeight: 700, cursor: "pointer", color: "#111c14" }}
                    >
                      −
                    </button>
                    <span style={{ minWidth: "24px", textAlign: "center", fontWeight: 700, fontSize: "14px" }}>
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(maxStock, q + 1))}
                      disabled={quantity >= maxStock}
                      style={{ width: "28px", height: "28px", border: "none", background: "transparent", fontSize: "16px", fontWeight: 700, cursor: "pointer", color: "#111c14" }}
                    >
                      +
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: "14px 20px",
            borderTop: "1px solid #e5ece3",
            backgroundColor: "#f6f9f4",
            display: "flex",
            alignItems: "center",
            gap: "10px",
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              height: "42px",
              padding: "0 16px",
              borderRadius: "9px",
              border: "1px solid #d1ddd0",
              background: "#fff",
              color: "#3a4a3e",
              fontSize: "13.5px",
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!isSelectedInStock || adding || loading}
            onClick={handleConfirmAdd}
            style={{
              flex: 1,
              height: "42px",
              borderRadius: "9px",
              border: "none",
              backgroundColor: isSelectedInStock ? "#156930" : "#cbd5cb",
              color: "#ffffff",
              fontSize: "14px",
              fontWeight: 700,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "8px",
              cursor: isSelectedInStock && !adding ? "pointer" : "not-allowed",
            }}
          >
            {adding ? <Loader2 size={16} className="gv-spin" /> : <ShoppingCart size={16} />}
            <span>
              {adding
                ? "Adding..."
                : isSelectedInStock
                  ? `Add to Basket · ₹${totalPrice}`
                  : "Out of Stock"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
