import { useState, useEffect } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  ShoppingCart,
  Check,
  Truck,
  Leaf,
  RefreshCw,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ChevronRight,
  Share2,
  Award,
  Play,
  Film,
  Loader2,
  ShieldCheck,
  Star,
} from "lucide-react";
import Navbar from "../../components/layout/Navbar";
import Footer from "../../components/layout/Footer";
import QuantitySelector from "../../components/common/QuantitySelector";
import ProductMediaGallery from "../../components/product/ProductMediaGallery";
import VariantPickerModal from "../../components/product/VariantPickerModal";
import useCart from "../../context/CartContext";
import useAuth from "../../hooks/useAuth";
import {
  getProductDetailsComplete,
  getProducts,
  getProductReviews,
  getProductReviewEligibility,
  createProductReview,
  resolveImageUrl,
  formatPrice,
  formatVariantLabel,
  calculateDiscount,
} from "../../services/productService";
import { getActiveOffers, getBestOfferForProduct } from "../../services/marketingService";
import "./ProductDetailsPage.css";

function RelatedCard({ product, offer, onSelectVariant }) {
  const { addToCart } = useCart();
  const [adding, setAdding] = useState(false);

  const inStock =
    product.is_in_stock !== undefined
      ? Boolean(product.is_in_stock)
      : Number(product.stock_quantity) > 0;

  const rawImg =
    product.primary_image ||
    (Array.isArray(product.images) && product.images.length > 0
      ? typeof product.images[0] === "string"
        ? product.images[0]
        : product.images[0]?.image || product.images[0]?.url
      : null) ||
    product.product_img;

  const handleQuickAdd = async () => {
    if (!inStock || adding) return;
    if (
      product.has_variants ||
      (Array.isArray(product.variants) && product.variants.length > 0)
    ) {
      onSelectVariant?.(product);
      return;
    }
    try {
      setAdding(true);
      await addToCart(product, 1, null);
    } finally {
      setAdding(false);
    }
  };

  return (
    <article className="gvd-rel-card">
      <Link to={`/products/${product.id}`} className="gvd-rel-media">
        <img
          src={resolveImageUrl(rawImg)}
          alt={product.name}
          className="gvd-rel-img"
          loading="lazy"
          onError={(e) => {
            e.target.onerror = null;
            e.target.src =
              "https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=600&q=80";
          }}
        />
        <span
          className="gvd-rel-badge"
          style={inStock && offer ? { backgroundColor: "#b91c1c" } : undefined}
        >
          {inStock ? (offer ? offer.badgeText : "Organic") : "Sold Out"}
        </span>
      </Link>
      <div className="gvd-rel-body">
        <span className="gvd-rel-cat">{product.category_name || "Produce"}</span>
        <h3 className="gvd-rel-name">
          <Link to={`/products/${product.id}`}>{product.name}</Link>
        </h3>
        <div className="gvd-rel-footer">
          <span className="gvd-rel-price">
          {offer ? (
            <>
              <span style={{ color: "#156930" }}>₹{offer.discountedPrice.toFixed(2)}</span>{" "}
              <s style={{ fontSize: "11.5px", color: "#8b988e", fontWeight: 500 }}>
                ₹{(parseFloat(product.price) || 0).toFixed(2)}
              </s>
            </>
          ) : (
            `₹${(parseFloat(product.price) || 0).toFixed(2)}${product.unit ? ` / ${product.unit}` : ""}`
          )}
        </span>
          <button
            type="button"
            className="gvd-rel-add"
            onClick={handleQuickAdd}
            disabled={!inStock || adding}
          >
            {adding ? <Loader2 size={12} className="gv-spin" /> : "+"}
            <span>Add</span>
          </button>
        </div>
      </div>
    </article>
  );
}

export default function ProductDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { addToCart } = useCart();
  const { isAuthenticated } = useAuth();

  const [reviews, setReviews] = useState([]);
  const [reviewsLoading, setReviewsLoading] = useState(false);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState("");
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewFeedback, setReviewFeedback] = useState({ type: "", message: "" });
  const [reviewEligibility, setReviewEligibility] = useState(null);

  const [product, setProduct] = useState(null);
  const [relatedProducts, setRelatedProducts] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [activeTab, setActiveTab] = useState("details");
  const [activeOffers, setActiveOffers] = useState([]);
  const [relatedVariantProduct, setRelatedVariantProduct] = useState(null);

  const [selectedImage, setSelectedImage] = useState(null);
  const [mediaMode, setMediaMode] = useState("image");
  const [selectedVariant, setSelectedVariant] = useState(null);

  useEffect(() => {
    let isMounted = true;
    async function loadProduct() {
      try {
        setLoading(true);
        setError(null);
        setQuantity(1);
        setMediaMode("image");
        setActiveTab("details");

        const prod = await getProductDetailsComplete(id);
        if (!isMounted) return;
        setProduct(prod);

        if (prod.images && prod.images.length > 0) {
          const primary = prod.images.find((img) => img.is_primary);
          setSelectedImage(primary ? primary.image : prod.images[0].image);
        } else if (prod.product_img) {
          setSelectedImage(prod.product_img);
        } else {
          setSelectedImage(null);
        }

        if (prod.variants && prod.variants.length > 0) {
          const inStockVariant = prod.variants.find(
            (v) => (v.stock_quantity || 0) > 0 && v.is_active !== false
          );
          setSelectedVariant(inStockVariant || prod.variants[0]);
        } else {
          setSelectedVariant(null);
        }

        // Load up to 4 related products
        try {
          const relatedData = await getProducts({
            categoryId: prod.product_category,
          });
          let others = (relatedData.results || []).filter((p) => p.id !== prod.id);
          if (others.length < 4) {
            const allData = await getProducts();
            const existingIds = new Set([prod.id, ...others.map((o) => o.id)]);
            const extra = (allData.results || []).filter(
              (p) => !existingIds.has(p.id)
            );
            others = [...others, ...extra];
          }
          if (isMounted) setRelatedProducts(others.slice(0, 4));
        } catch (relatedErr) {
          console.warn("Unable to load related products", relatedErr);
        }
      } catch (err) {
        if (isMounted) {
          console.error("Error loading product detail:", err);
          setError("Product could not be found or has been deactivated.");
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    if (id) {
      loadProduct();
      setReviewsLoading(true);
      getProductReviews(id)
        .then((res) => {
          if (isMounted) setReviews(Array.isArray(res) ? res : res?.results || []);
        })
        .catch(() => {
          if (isMounted) setReviews([]);
        })
        .finally(() => {
          if (isMounted) setReviewsLoading(false);
        });
      getActiveOffers()
        .then((list) => {
          if (isMounted && Array.isArray(list)) setActiveOffers(list);
        })
        .catch(() => {});
      getProductReviewEligibility(id)
        .then((data) => {
          if (isMounted) setReviewEligibility(data);
        })
        .catch(() => {
          if (isMounted) setReviewEligibility(null);
        });
      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    return () => {
      isMounted = false;
    };
  }, [id]);

  const handleVariantSelect = (variant) => {
    setSelectedVariant(variant);
    const maxForVariant =
      typeof variant?.stock_quantity === "number" ? variant.stock_quantity : 99;
    if (quantity > maxForVariant) {
      setQuantity(Math.max(1, maxForVariant));
    }
  };

  if (loading) {
    return (
      <div className="gvd-page">
        <Navbar />
        <main className="gvd-main">
          <div className="gvd-container">
            <div className="gv-details-skeleton">
              <div className="gv-skeleton-media" />
              <div className="gv-skeleton-info">
                <div className="gv-skeleton-line gv-skeleton-line--title" />
                <div className="gv-skeleton-line gv-skeleton-line--price" />
                <div className="gv-skeleton-line gv-skeleton-line--desc" />
                <div className="gv-skeleton-line gv-skeleton-line--desc" />
              </div>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="gvd-page">
        <Navbar />
        <main className="gvd-main">
          <div className="gvd-container">
            <div className="gv-error-state-card">
              <AlertCircle size={44} className="gv-error-icon" />
              <h2>Product Not Found</h2>
              <p>
                {error ||
                  "This produce item is currently unavailable in our harvest records."}
              </p>
              <div className="gv-error-actions">
                <Link to="/products" className="gv-btn gv-btn--primary">
                  <ArrowLeft size={16} /> Return to Marketplace
                </Link>
                <button
                  type="button"
                  className="gv-btn gv-btn--secondary"
                  onClick={() => window.location.reload()}
                >
                  <RefreshCw size={14} /> Retry
                </button>
              </div>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const hasVariants =
    Array.isArray(product?.variants) && product.variants.length > 0;
  const anyVariantInStock =
    hasVariants &&
    product.variants.some(
      (v) => (v.stock_quantity || 0) > 0 && v.is_active !== false
    );

  const inStock = selectedVariant
    ? (selectedVariant.stock_quantity || 0) > 0 &&
      selectedVariant.is_active !== false
    : hasVariants
      ? anyVariantInStock
      : product?.is_in_stock !== undefined
        ? product.is_in_stock
        : (product?.stock_quantity || 0) > 0;

  const currentStockQuantity = selectedVariant
    ? selectedVariant.stock_quantity
    : hasVariants
      ? product.variants.reduce(
          (acc, v) => acc + (v.is_active !== false ? v.stock_quantity || 0 : 0),
          0
        )
      : product?.stock_quantity;

  const maxStock = Math.max(1, currentStockQuantity || 1);
  const hasVideo = Boolean(
    product?.video?.video || product?.promotion_video?.video
  );

  const displayPrice = selectedVariant
    ? parseFloat(selectedVariant.price) || 0
    : parseFloat(product.price) || 0;

  const displayMrp = selectedVariant?.mrp ? parseFloat(selectedVariant.mrp) : null;
  const discountPercent = calculateDiscount(displayPrice, displayMrp);
  const activeOffer = getBestOfferForProduct(product, activeOffers, displayPrice);
  const effectivePrice = activeOffer ? activeOffer.discountedPrice : displayPrice;

  const displayUnit = selectedVariant
    ? formatVariantLabel(selectedVariant)
    : product.unit || "unit";

  const subtotal = (effectivePrice * quantity).toFixed(2);

  const handleAddToCart = async () => {
    if (!inStock || isAddingToCart) return;
    setIsAddingToCart(true);
    try {
      await addToCart(product, quantity, selectedVariant);
    } finally {
      setIsAddingToCart(false);
    }
  };

  const handleBuyNow = async () => {
    if (!inStock || isAddingToCart) return;
    setIsAddingToCart(true);
    try {
      const res = await addToCart(product, quantity, selectedVariant);
      if (res?.success) {
        navigate("/checkout");
      }
    } finally {
      setIsAddingToCart(false);
    }
  };

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  return (
    <div className="gvd-page">
      <Navbar />

      <main className="gvd-main">
        <div className="gvd-container">
          {/* Compact Breadcrumb */}
          <nav className="gvd-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <ChevronRight size={13} aria-hidden="true" />
            <Link to="/products">Marketplace</Link>
            <ChevronRight size={13} aria-hidden="true" />
            <Link to={`/products?category=${product.product_category}`}>
              {product.category_name || "Produce"}
            </Link>
            <ChevronRight size={13} aria-hidden="true" />
            <strong>{product.name}</strong>
          </nav>

          {/* Top 2-Column Hero */}
          <section className="gvd-hero-grid">
            {/* Left Gallery */}
            <div className="gvd-gallery-col">
              <ProductMediaGallery
                key={product.id}
                images={product.images}
                video={product.video || product.promotion_video}
                productImg={product.product_img}
                productName={product.name}
                imageDuration={3000}
                inStock={inStock}
                zoomScale={2.2}
                activeImageUrl={selectedImage}
                mediaMode={mediaMode}
                onActiveMediaChange={(activeItem) => {
                  if (activeItem.type === "image") {
                    setSelectedImage(activeItem.url);
                    setMediaMode("image");
                  } else if (activeItem.type === "video") {
                    setMediaMode("video");
                  }
                }}
              />

              <div className="gvd-batch-strip">
                <div className="gvd-batch-left">
                  <div className="gvd-batch-icon" aria-hidden="true">
                    <ShieldCheck size={17} />
                  </div>
                  <div className="gvd-batch-meta">
                    <strong>Certified Organic Harvest Batch</strong>
                    <span>Cold-chain protected from farm gate to doorstep</span>
                  </div>
                </div>
                <span className="gvd-batch-pill">Grade A</span>
              </div>
            </div>

            {/* Right Purchase Card */}
            <div className="gvd-buy-card">
              <div className="gvd-buy-top-row">
                <span className="gvd-eyebrow">
                  Fresh Harvest • {product.category_name || "Organic Produce"}
                </span>
                <button
                  type="button"
                  className="gvd-share-btn"
                  onClick={handleShare}
                  aria-label="Share product link"
                >
                  <Share2 size={14} aria-hidden="true" />
                  <span>{copiedLink ? "Copied!" : "Share"}</span>
                </button>
              </div>

              <h1 className="gvd-title">{product.name}</h1>

              <div className="gvd-meta-badges">
                <span className="gvd-verified-chip">
                  <Leaf size={13} aria-hidden="true" />
                  <span>100% Organic Certified</span>
                </span>
                {(product.approved_review_count || 0) > 0 && product.average_rating != null && (
                  <button
                    type="button"
                    onClick={() => setActiveTab("reviews")}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "5px",
                      padding: "3px 10px",
                      borderRadius: "999px",
                      border: "1px solid #fde68a",
                      background: "#fefce8",
                      color: "#854d0e",
                      fontSize: "12px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                    title="Jump to customer reviews"
                  >
                    <Star size={13} fill="#eab308" stroke="#eab308" />
                    <span>{Number(product.average_rating).toFixed(1)}</span>
                    <span style={{ fontWeight: 500, color: "#713f12" }}>
                      ({product.approved_review_count})
                    </span>
                  </button>
                )}
                {selectedVariant?.sku && (
                  <span className="gvd-sku-chip">
                    SKU: <strong>{selectedVariant.sku}</strong>
                  </span>
                )}
              </div>

              {/* Price Box */}
              <div className="gvd-price-box">
                <div className="gvd-price-line">
                  <span className="gvd-price">
                    ₹{effectivePrice.toFixed(2)}
                  </span>
                  <span className="gvd-unit">/ {displayUnit}</span>
                  {activeOffer && (
                    <span className="gvd-mrp">₹{displayPrice.toFixed(2)}</span>
                  )}
                  {!activeOffer && displayMrp && displayMrp > displayPrice && (
                    <span className="gvd-mrp">₹{displayMrp.toFixed(2)}</span>
                  )}
                  {activeOffer ? (
                    <span className="gvd-discount-pill">
                      {activeOffer.badgeText} · {activeOffer.name}
                    </span>
                  ) : discountPercent > 0 ? (
                    <span className="gvd-discount-pill">
                      {discountPercent}% OFF
                    </span>
                  ) : null}
                </div>

                <div className={`gvd-stock-row ${inStock ? "" : "is-out"}`}>
                  {inStock ? (
                    <>
                      <Check size={14} aria-hidden="true" />
                      <span>
                        In Stock ({currentStockQuantity} {displayUnit} available)
                      </span>
                    </>
                  ) : (
                    <>
                      <AlertCircle size={14} aria-hidden="true" />
                      <span>Currently out of stock</span>
                    </>
                  )}
                </div>
              </div>

              {/* Variant Selector */}
              {hasVariants && (
                <div className="gvd-variants-wrap">
                  <div className="gvd-section-label">
                    <strong>Select Harvest Size &amp; Pack</strong>
                    {selectedVariant && (
                      <span>
                        Selected: <strong>{formatVariantLabel(selectedVariant)}</strong>
                      </span>
                    )}
                  </div>

                  <div
                    className="gvd-variants-grid"
                    role="radiogroup"
                    aria-label="Package sizes"
                  >
                    {product.variants.map((v) => {
                      const isSelected = selectedVariant?.id === v.id;
                      const isVariantInStock =
                        (v.stock_quantity || 0) > 0 && v.is_active !== false;
                      const vPrice = parseFloat(v.price) || 0;
                      const vMrp = v.mrp ? parseFloat(v.mrp) : null;
                      const vOffer = getBestOfferForProduct(product, activeOffers, vPrice);
                      const vEffective = vOffer ? vOffer.discountedPrice : vPrice;
                      const vDisc = vOffer ? null : calculateDiscount(vPrice, vMrp);

                      return (
                        <button
                          key={v.id}
                          type="button"
                          role="radio"
                          aria-checked={isSelected}
                          disabled={!isVariantInStock}
                          className={`gvd-variant-btn ${
                            isSelected ? "is-selected" : ""
                          }`}
                          onClick={() => handleVariantSelect(v)}
                        >
                          <span className="gvd-variant-top">
                            <span>{formatVariantLabel(v)}</span>
                            {isSelected && <Check size={13} color="#156930" />}
                          </span>
                          <span className="gvd-variant-price">
                            ₹{vEffective.toFixed(2)}
                          </span>
                          {vOffer ? (
                            <span className="gvd-variant-off">{vOffer.badgeText}</span>
                          ) : vDisc > 0 ? (
                            <span className="gvd-variant-off">{vDisc}% OFF</span>
                          ) : null}
                          {!isVariantInStock && (
                            <span className="gvd-variant-off">Out of stock</span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Watch Video Callout */}
              {hasVideo && mediaMode !== "video" && (
                <div className="gvd-video-bar">
                  <div className="gvd-video-left">
                    <Film size={18} color="#156930" />
                    <div>
                      <strong>Watch Farm Video</strong>
                      <span>
                        {product.video?.title || "See the harvest story & quality"}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="gvd-video-btn"
                    onClick={() => {
                      setMediaMode("video");
                      window.scrollTo({ top: 100, behavior: "smooth" });
                    }}
                  >
                    <Play size={12} fill="currentColor" /> Play
                  </button>
                </div>
              )}

              {/* Quantity + Add to Cart + Buy Now */}
              <div className="gvd-actions-row">
                {inStock && (
                  <div className="gvd-qty-wrap">
                    <QuantitySelector
                      quantity={quantity}
                      max={maxStock}
                      min={1}
                      onChange={setQuantity}
                    />
                  </div>
                )}

                <button
                  type="button"
                  className="gvd-btn-cart"
                  onClick={handleAddToCart}
                  disabled={!inStock || isAddingToCart}
                >
                  {isAddingToCart ? (
                    <Loader2 size={17} className="gv-spin" />
                  ) : (
                    <ShoppingCart size={17} />
                  )}
                  <span>{isAddingToCart ? "Adding…" : "Add to Cart"}</span>
                </button>

                <button
                  type="button"
                  className="gvd-btn-buy"
                  onClick={handleBuyNow}
                  disabled={!inStock || isAddingToCart}
                >
                  Buy Now
                </button>
              </div>

              {inStock && (
                <div className="gvd-subtotal-line">
                  <span>
                    Subtotal ({quantity} × {displayUnit})
                  </span>
                  <strong>₹{subtotal}</strong>
                </div>
              )}

              {/* 3-Col Trust Strip */}
              <div className="gvd-trust-row">
                <div className="gvd-trust-item">
                  <Truck size={17} className="gvd-trust-icon" />
                  <div>
                    <strong>Cold-Chain Delivery</strong>
                    <span>Chilled post-harvest</span>
                  </div>
                </div>
                <div className="gvd-trust-item">
                  <Leaf size={17} className="gvd-trust-icon" />
                  <div>
                    <strong>Zero Chemical Wax</strong>
                    <span>100% natural skin</span>
                  </div>
                </div>
                <div className="gvd-trust-item">
                  <Award size={17} className="gvd-trust-icon" />
                  <div>
                    <strong>Direct Farm Support</strong>
                    <span>Fair grower pricing</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Tabbed Specifications Card */}
          <section className="gvd-tabs-card" aria-label="Product specifications">
            <div className="gvd-tab-bar" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "details"}
                className={`gvd-tab-btn ${activeTab === "details" ? "is-active" : ""}`}
                onClick={() => setActiveTab("details")}
              >
                Product Details &amp; Highlights
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "farm"}
                className={`gvd-tab-btn ${activeTab === "farm" ? "is-active" : ""}`}
                onClick={() => setActiveTab("farm")}
              >
                Farm &amp; Traceability
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "storage"}
                className={`gvd-tab-btn ${activeTab === "storage" ? "is-active" : ""}`}
                onClick={() => setActiveTab("storage")}
              >
                Storage &amp; Delivery Prep
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "reviews"}
                className={`gvd-tab-btn ${activeTab === "reviews" ? "is-active" : ""}`}
                onClick={() => setActiveTab("reviews")}
              >
                Customer Reviews ({product.approved_review_count ?? reviews.length})
              </button>
            </div>

            <div className="gvd-tab-panel">
              {activeTab === "details" && (
                <>
                  <h2 className="gvd-panel-title">About This Harvest</h2>
                  <p className="gvd-panel-desc">
                    {product.description ||
                      "Naturally grown and harvested fresh from verified partner orchards. Sourced under sustainable cultivation standards with complete cold-chain integrity from farm gate to your kitchen."}
                  </p>

                  <span className="gvd-spec-label">
                    Agricultural Specifications
                  </span>
                  <div className="gvd-specs-grid">
                    <div className="gvd-spec-item">
                      <span>Category</span>
                      <strong>{product.category_name || "Organic Produce"}</strong>
                    </div>
                    <div className="gvd-spec-item">
                      <span>Cultivation Method</span>
                      <strong>Certified Regenerative Organic</strong>
                    </div>
                    <div className="gvd-spec-item">
                      <span>Pest Management</span>
                      <strong>Natural Compost &amp; Zero Synthetics</strong>
                    </div>
                    <div className="gvd-spec-item">
                      <span>Available Unit</span>
                      <strong>{displayUnit}</strong>
                    </div>
                    <div className="gvd-spec-item">
                      <span>Packaging</span>
                      <strong>Eco-Friendly Protective Pack</strong>
                    </div>
                    <div className="gvd-spec-item">
                      <span>Quality Grade</span>
                      <strong>Grade A • Hand-Inspected</strong>
                    </div>
                  </div>

                  <div className="gvd-highlights-strip">
                    <div className="gvd-highlight-tile">
                      <strong>100%</strong>
                      <span>Organic Certified</span>
                    </div>
                    <div className="gvd-highlight-tile">
                      <strong>&lt; 24h</strong>
                      <span>Harvest to Door</span>
                    </div>
                    <div className="gvd-highlight-tile">
                      <strong>0%</strong>
                      <span>Synthetic Pesticides</span>
                    </div>
                    <div className="gvd-highlight-tile">
                      <strong>85%</strong>
                      <span>Direct Farm Payout</span>
                    </div>
                  </div>
                </>
              )}

              {activeTab === "farm" && (
                <>
                  <h2 className="gvd-panel-title">Farm &amp; Traceability</h2>
                  <p className="gvd-panel-desc">
                    Every batch listed on Green Village is sourced directly from
                    partner family farms committed to regenerative soil health.
                    Produce is harvested at peak ripeness, weighed accurately,
                    and dispatched without chemical ripening baths or middlemen
                    storage delays.
                  </p>
                  <div className="gvd-specs-grid">
                    <div className="gvd-spec-item">
                      <span>Sourcing Model</span>
                      <strong>Direct from Partner Growers</strong>
                    </div>
                    <div className="gvd-spec-item">
                      <span>Soil Testing</span>
                      <strong>Periodic Residue &amp; Health Audits</strong>
                    </div>
                    <div className="gvd-spec-item">
                      <span>Grading</span>
                      <strong>Single-Origin Batch Sorting</strong>
                    </div>
                  </div>
                </>
              )}

              {activeTab === "storage" && (
                <>
                  <h2 className="gvd-panel-title">Storage &amp; Delivery Prep</h2>
                  <p className="gvd-panel-desc">
                    Orders are packed in breathable, protective eco-totes and
                    transported through temperature-controlled logistics to
                    preserve natural aroma, crunch, and nutrients upon arrival.
                  </p>
                  <div className="gvd-specs-grid">
                    <div className="gvd-spec-item">
                      <span>Dispatch Window</span>
                      <strong>Same-Day / Next Morning</strong>
                    </div>
                    <div className="gvd-spec-item">
                      <span>Recommended Care</span>
                      <strong>Store Cool &amp; Dry / Refrigerate as Needed</strong>
                    </div>
                    <div className="gvd-spec-item">
                      <span>Support</span>
                      <strong>Easy Replacement for Transit Issues</strong>
                    </div>
                  </div>
                </>
              )}

              {activeTab === "reviews" && (
                <>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px", marginBottom: "16px" }}>
                    <h2 className="gvd-panel-title" style={{ margin: 0 }}>Customer Harvest Reviews</h2>
                    {(product.approved_review_count || 0) > 0 && product.average_rating != null && (
                      <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", padding: "6px 14px", borderRadius: "999px", background: "#fefce8", border: "1px solid #fde68a" }}>
                        <Star size={16} fill="#eab308" stroke="#eab308" />
                        <strong style={{ fontSize: "15px", color: "#713f12" }}>
                          {Number(product.average_rating).toFixed(1)} / 5
                        </strong>
                        <span style={{ fontSize: "12.5px", color: "#854d0e" }}>
                          ({product.approved_review_count}{" "}
                          {product.approved_review_count === 1 ? "review" : "reviews"})
                        </span>
                      </div>
                    )}
                  </div>
                  {!isAuthenticated ? (
                    <p className="gvd-panel-desc" style={{ marginBottom: "18px" }}>
                      <Link to="/login" style={{ color: "#156930", fontWeight: 700 }}>Sign in</Link>{" "}
                      with an account that has purchased this product to leave a rating.
                    </p>
                  ) : reviewEligibility && !reviewEligibility.can_review ? (
                    <div
                      style={{
                        marginBottom: "20px",
                        padding: "13px 16px",
                        borderRadius: "10px",
                        background: "#f4f8f3",
                        border: "1px solid #dbe6da",
                        fontSize: "13.5px",
                        color: "#3a4a3e",
                      }}
                    >
                      {reviewEligibility.reason === "already_reviewed" ? (
                        <>
                          You have already rated this product.{" "}
                          <Link
                            to="/profile?tab=reviews"
                            style={{ color: "#156930", fontWeight: 700 }}
                          >
                            Manage your review in My Reviews
                          </Link>
                          .
                        </>
                      ) : (
                        <>
                          Only verified buyers who have purchased and paid for (or received) this product can submit a rating.
                        </>
                      )}
                    </div>
                  ) : (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        setReviewSubmitting(true);
                        setReviewFeedback({ type: "", message: "" });
                        try {
                          await createProductReview(product.id, {
                            rating: reviewRating,
                            review_text: reviewText.trim(),
                          });
                          setReviewText("");
                          setReviewRating(5);
                          setReviewEligibility({
                            can_review: false,
                            has_purchased: true,
                            has_reviewed: true,
                            reason: "already_reviewed",
                          });
                          setReviewFeedback({
                            type: "success",
                            message: "Thank you! Your rating has been submitted and is pending admin approval.",
                          });
                        } catch (err) {
                          const msg =
                            err?.response?.data?.detail ||
                            err?.response?.data?.non_field_errors?.[0] ||
                            "Could not submit your review. Only verified buyers can rate this product.";
                          setReviewFeedback({ type: "error", message: msg });
                        } finally {
                          setReviewSubmitting(false);
                        }
                      }}
                      style={{ marginBottom: "22px", padding: "16px", borderRadius: "10px", background: "#f4f8f3", border: "1px solid #e1eae0", display: "flex", flexDirection: "column", gap: "10px" }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <span style={{ fontSize: "13px", fontWeight: 700 }}>Your Rating:</span>
                        {[1, 2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setReviewRating(n)}
                            style={{ background: "none", border: "none", cursor: "pointer", padding: "2px" }}
                            aria-label={`Rate ${n} stars`}
                          >
                            <Star
                              size={20}
                              fill={n <= reviewRating ? "#eab308" : "none"}
                              stroke={n <= reviewRating ? "#eab308" : "#94a3b8"}
                            />
                          </button>
                        ))}
                        <span style={{ fontSize: "12.5px", color: "#4f5f53", fontWeight: 600 }}>
                          ({reviewRating} / 5)
                        </span>
                      </div>
                      <textarea
                        rows={2}
                        placeholder="Share how fresh and delicious this harvest was (optional)..."
                        value={reviewText}
                        onChange={(e) => setReviewText(e.target.value)}
                        style={{ width: "100%", padding: "10px 12px", borderRadius: "8px", border: "1px solid #cdd9cb", fontSize: "13.5px", background: "#fff" }}
                      />
                      {reviewFeedback.message && (
                        <div style={{ fontSize: "12.5px", fontWeight: 600, color: reviewFeedback.type === "error" ? "#b91c1c" : "#156930" }}>
                          {reviewFeedback.message}
                        </div>
                      )}
                      <div>
                        <button
                          type="submit"
                          disabled={reviewSubmitting}
                          style={{ padding: "8px 18px", borderRadius: "8px", border: "none", background: "#156930", color: "#fff", fontSize: "13px", fontWeight: 700, cursor: "pointer" }}
                        >
                          {reviewSubmitting ? "Submitting…" : "Submit Rating"}
                        </button>
                      </div>
                    </form>
                  )}

                  {reviewsLoading ? (
                    <p style={{ color: "#5b6b5f", fontSize: "13.5px" }}>Loading reviews…</p>
                  ) : reviews.length === 0 ? (
                    <p style={{ color: "#5b6b5f", fontSize: "13.5px" }}>No approved reviews yet. Be the first to rate this harvest!</p>
                  ) : (
                    <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                      {reviews.map((rev) => (
                        <article key={rev.id} style={{ padding: "14px 16px", borderRadius: "10px", border: "1px solid #e4ece2", background: "#fbfdf9" }}>
                          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px", marginBottom: "6px", flexWrap: "wrap" }}>
                            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                              <strong style={{ fontSize: "13.5px", color: "#111c14" }}>
                                {rev.display_name || rev.user_name || rev.user?.full_name || "Verified Customer"}
                              </strong>
                              {rev.created_at && (
                                <span style={{ fontSize: "11.5px", color: "#6b7a6f" }}>
                                  {new Date(rev.created_at).toLocaleDateString("en-IN", {
                                    year: "numeric",
                                    month: "short",
                                    day: "numeric",
                                  })}
                                </span>
                              )}
                            </div>
                            <span style={{ display: "inline-flex", gap: "2px" }}>
                              {[1, 2, 3, 4, 5].map((n) => (
                                <Star
                                  key={n}
                                  size={13}
                                  fill={n <= rev.rating ? "#eab308" : "none"}
                                  stroke={n <= rev.rating ? "#eab308" : "#cbd5e1"}
                                />
                              ))}
                            </span>
                          </div>
                          {rev.review_text ? (
                            <p style={{ margin: 0, fontSize: "13.5px", color: "#3a4a3e", lineHeight: 1.55 }}>
                              {rev.review_text}
                            </p>
                          ) : (
                            <p style={{ margin: 0, fontSize: "12.5px", color: "#6b7a6f", fontStyle: "italic" }}>
                              Rated {rev.rating} out of 5 stars.
                            </p>
                          )}
                        </article>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          </section>

          {/* Related Products */}
          {relatedProducts.length > 0 && (
            <section aria-label="Related harvests">
              <div className="gvd-related-head">
                <div>
                  <span className="gvd-eyebrow">Complementary Picks</span>
                  <h2 className="gvd-related-title">
                    Pairs Well With Your Harvest
                  </h2>
                </div>
                <Link to="/products" className="gvd-related-link">
                  <span>Explore All Marketplace</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>

              <div className="gvd-related-grid">
                {relatedProducts.map((rel) => (
                  <RelatedCard
                    key={rel.id}
                    product={rel}
                    offer={getBestOfferForProduct(rel, activeOffers)}
                    onSelectVariant={setRelatedVariantProduct}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      </main>

      <Footer />

      {relatedVariantProduct && (
        <VariantPickerModal
          product={relatedVariantProduct}
          offers={activeOffers}
          onClose={() => setRelatedVariantProduct(null)}
        />
      )}
    </div>
  );
}
