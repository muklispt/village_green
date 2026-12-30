import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Leaf,
  ArrowRight,
  ShieldCheck,
  Truck,
  ShoppingCart,
  RefreshCw,
  Sprout,
  Apple,
  Wheat,
  Milk,
  Droplets,
  Flower2,
  MousePointerClick,
  Lock,
  Star,
  Check,
  AlertCircle,
  Loader2,
  Sparkles,
} from "lucide-react";
import Navbar from "../../components/layout/Navbar";
import Footer from "../../components/layout/Footer";
import VariantPickerModal from "../../components/product/VariantPickerModal";
import useCart from "../../context/CartContext";
import {
  getCategories,
  getProducts,
  resolveImageUrl,
  formatPrice,
} from "../../services/productService";
import { getActiveOffers } from "../../services/marketingService";
import "./Home.css";

function getCategoryIcon(name = "") {
  const n = name.toLowerCase();
  if (n.includes("veg") || n.includes("green") || n.includes("leaf")) return Sprout;
  if (n.includes("fruit") || n.includes("berry") || n.includes("orchard")) return Apple;
  if (n.includes("grain") || n.includes("pulse") || n.includes("rice") || n.includes("wheat")) return Wheat;
  if (n.includes("dairy") || n.includes("milk") || n.includes("cheese") || n.includes("ghee")) return Milk;
  if (n.includes("honey") || n.includes("oil") || n.includes("liquid")) return Droplets;
  if (n.includes("herb") || n.includes("spice") || n.includes("flower")) return Flower2;
  return Leaf;
}

const TESTIMONIALS = [
  {
    initials: "SC",
    name: "Sarah Chen",
    role: "Verified Subscriber",
    quote:
      "The vegetables taste completely different from supermarket produce — so fresh and crisp! Knowing exactly which farm grew our food makes dinner time feel so much more connected.",
  },
  {
    initials: "MR",
    name: "Marcus Roberts",
    role: "Loyal Customer",
    quote:
      "The weekly farm box has transformed how our family eats. The raw honey and fresh orchard picks are exceptional quality. Delivery is always punctual and polite.",
  },
  {
    initials: "EL",
    name: "Elena Larson",
    role: "Verified Subscriber",
    quote:
      "Absolute game changer for clean eating. Customer support is incredible, and the traceability features let us see the exact harvest logs for our produce.",
  },
];

function getBestOfferForProduct(product, offers) {
  if (!product || !Array.isArray(offers) || offers.length === 0) return null;
  const prodId = String(product.id);
  const catId = String(
    typeof product.product_category === "object"
      ? product.product_category?.id ?? ""
      : product.product_category ?? ""
  );
  const basePrice = parseFloat(product.price) || 0;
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
}

function HomeProductCard({ product, offer, onSelectVariant }) {
  const { addToCart } = useCart();
  const [isAdding, setIsAdding] = useState(false);

  const inStock =
    product.is_in_stock !== undefined
      ? Boolean(product.is_in_stock)
      : Number(product.stock_quantity) > 0;

  const rawImage =
    product.primary_image ||
    (Array.isArray(product.images) && product.images.length > 0
      ? typeof product.images[0] === "string"
        ? product.images[0]
        : product.images[0]?.image || product.images[0]?.url
      : null) ||
    product.product_img;

  const imageUrl = resolveImageUrl(rawImage);
  const basePriceNum = parseFloat(product.price) || 0;
  const priceText = `₹${basePriceNum.toFixed(2)}`;
  const unitText = product.unit ? `/ ${product.unit}` : "";

  const handleQuickAdd = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!inStock || isAdding) return;

    if (
      product.has_variants ||
      (Array.isArray(product.variants) && product.variants.length > 0)
    ) {
      onSelectVariant?.(product);
      return;
    }

    try {
      setIsAdding(true);
      await addToCart(product, 1, null);
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <article className="gvh-prod-card">
      <Link to={`/products/${product.id}`} className="gvh-prod-media">
        <img
          src={imageUrl}
          alt={product.name}
          className="gvh-prod-img"
          loading="lazy"
          onError={(e) => {
            e.target.onerror = null;
            e.target.src =
              "https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=600&q=80";
          }}
        />
        <span
          className={`gvh-prod-badge ${inStock ? "" : "gvh-prod-badge--soldout"}`}
          style={inStock && offer ? { backgroundColor: "#b91c1c" } : undefined}
        >
          {inStock ? (offer ? offer.badgeText : "Organic") : "Sold Out"}
        </span>
      </Link>

      <div className="gvh-prod-body">
        <span className="gvh-prod-origin">
          {offer ? (
            <span style={{ color: "#b91c1c", fontWeight: 700 }}>{offer.name}</span>
          ) : (
            product.category_name || "Green Village Farm"
          )}
        </span>

        <h3 className="gvh-prod-title">
          <Link to={`/products/${product.id}`}>{product.name}</Link>
        </h3>

        <div className={`gvh-prod-meta-row ${inStock ? "" : "is-out"}`}>
          {inStock ? (
            <>
              <Check size={13} aria-hidden="true" />
              <span>
                {product.has_variants
                  ? "Fresh stock • Multiple sizes"
                  : `In stock (${product.stock_quantity} ${product.unit || "left"})`}
              </span>
            </>
          ) : (
            <>
              <AlertCircle size={13} aria-hidden="true" />
              <span>Currently unavailable</span>
            </>
          )}
        </div>

        <div className="gvh-prod-footer">
          <div className="gvh-prod-price-wrap">
            {offer ? (
              <>
                <span className="gvh-prod-price" style={{ color: "#156930" }}>
                  ₹{offer.discountedPrice.toFixed(2)}
                </span>
                <span style={{ fontSize: "12px", color: "#8b988e", textDecoration: "line-through" }}>
                  {priceText}
                </span>
              </>
            ) : (
              <span className="gvh-prod-price">{priceText}</span>
            )}
            {unitText && <span className="gvh-prod-unit">{unitText}</span>}
          </div>

          <button
            type="button"
            className="gvh-prod-cart-btn"
            onClick={handleQuickAdd}
            disabled={!inStock || isAdding}
            aria-label={`Add ${product.name} to basket`}
            title={inStock ? "Add to basket" : "Out of stock"}
          >
            {isAdding ? (
              <Loader2 size={17} className="gv-spin" aria-hidden="true" />
            ) : (
              <ShoppingCart size={17} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </article>
  );
}

export default function Home() {
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [activeOffers, setActiveOffers] = useState([]);
  const [variantProduct, setVariantProduct] = useState(null);
  const [selectedCategoryTab, setSelectedCategoryTab] = useState("all");
  const [loadingCategories, setLoadingCategories] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [errorCategories, setErrorCategories] = useState(null);
  const [errorProducts, setErrorProducts] = useState(null);

  useEffect(() => {
    let isMounted = true;
    async function loadCategories() {
      try {
        setLoadingCategories(true);
        setErrorCategories(null);
        const data = await getCategories();
        if (isMounted) setCategories(Array.isArray(data) ? data : []);
      } catch {
        if (isMounted) setErrorCategories("Unable to load produce categories.");
      } finally {
        if (isMounted) setLoadingCategories(false);
      }
    }
    loadCategories();
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    async function loadProducts() {
      try {
        setLoadingProducts(true);
        setErrorProducts(null);
        const data = await getProducts();
        if (isMounted) setProducts(data?.results || []);
      } catch {
        if (isMounted) setErrorProducts("Unable to load featured products.");
      } finally {
        if (isMounted) setLoadingProducts(false);
      }
    }
    loadProducts();
    getActiveOffers()
      .then((list) => {
        if (isMounted && Array.isArray(list)) setActiveOffers(list);
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  const productCountByCategory = useMemo(() => {
    const map = {};
    products.forEach((p) => {
      const cid =
        typeof p.product_category === "object"
          ? p.product_category?.id
          : p.product_category;
      if (cid != null) {
        map[cid] = (map[cid] || 0) + 1;
      }
    });
    return map;
  }, [products]);

  const { offeredProducts, regularProducts } = useMemo(() => {
    const offered = [];
    const regular = [];
    products.forEach((p) => {
      const bestOffer = getBestOfferForProduct(p, activeOffers);
      if (bestOffer) {
        offered.push({ product: p, offer: bestOffer });
      } else {
        regular.push(p);
      }
    });
    return { offeredProducts: offered, regularProducts: regular };
  }, [products, activeOffers]);

  const filteredProducts = useMemo(() => {
    const baseList = offeredProducts.length > 0 ? regularProducts : products;
    return selectedCategoryTab === "all"
      ? baseList
      : baseList.filter(
          (p) =>
            p.product_category === selectedCategoryTab ||
            p.product_category?.id === selectedCategoryTab
        );
  }, [offeredProducts.length, regularProducts, products, selectedCategoryTab]);

  const displayedCategories = categories.slice(0, 6);
  const filterCategories = categories.slice(0, 4);

  return (
    <div className="gvh-page">
      <Navbar />

      <main className="gvh-main">
        {/* 1. HERO SECTION */}
        <section className="gvh-hero">
          <div className="gvh-container">
            <div className="gvh-hero-grid">
              <div className="gvh-hero-copy">
                <div className="gvh-hero-pill">
                  <ShieldCheck size={15} aria-hidden="true" />
                  <span>Certified 100% Organic Supply Chain</span>
                </div>

                <h1 className="gvh-hero-title">
                  Direct from Farm to Your Table
                </h1>

                <p className="gvh-hero-subtitle">
                  Experience the absolute freshest produce, sustainably grown by
                  local farmers who care about the soil, the community, and your
                  family’s health.
                </p>

                <div className="gvh-hero-actions">
                  <Link to="/products" className="gvh-btn gvh-btn--primary">
                    <span>Shop Products</span>
                    <ArrowRight size={17} aria-hidden="true" />
                  </Link>
                  <Link to="/categories" className="gvh-btn gvh-btn--muted">
                    <span>Explore Categories</span>
                  </Link>
                </div>

                <div className="gvh-hero-stats">
                  <div className="gvh-stat">
                    <span className="gvh-stat-value">150+</span>
                    <span className="gvh-stat-label">Local Farms</span>
                  </div>
                  <div className="gvh-stat">
                    <span className="gvh-stat-value">100%</span>
                    <span className="gvh-stat-label">Chemical Free</span>
                  </div>
                  <div className="gvh-stat">
                    <span className="gvh-stat-value">24h</span>
                    <span className="gvh-stat-label">Harvest to Door</span>
                  </div>
                </div>
              </div>

              <div className="gvh-hero-media">
                <img
                  src="https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=1200&q=80"
                  alt="Fresh organic vegetables and tomatoes growing on the farm"
                  className="gvh-hero-img"
                />
                <div className="gvh-hero-farm-card">
                  <div className="gvh-hero-farm-left">
                    <div className="gvh-hero-farm-icon" aria-hidden="true">
                      <Leaf size={19} />
                    </div>
                    <div className="gvh-hero-farm-meta">
                      <strong>Sunny Valley Farm</strong>
                      <span>Harvested 4 hours ago</span>
                    </div>
                  </div>
                  <span className="gvh-grade-badge">Grade A</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. EXPLORE CATEGORIES */}
        <section id="farms" className="gvh-section gvh-section--white">
          <div className="gvh-container">
            <div className="gvh-section-head">
              <div>
                <span className="gvh-eyebrow">Browse Collections</span>
                <h2 className="gvh-section-title">Explore Categories</h2>
              </div>
              <p className="gvh-section-aside">
                Handpicked categories featuring sustainably harvested foods
                straight from our trusted local partner farms.
              </p>
            </div>

            {loadingCategories ? (
              <div className="gvh-cat-grid">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="gvh-skeleton gvh-skeleton--cat" />
                ))}
              </div>
            ) : errorCategories ? (
              <div className="gvh-state-box">
                <p>{errorCategories}</p>
                <button
                  type="button"
                  className="gvh-btn gvh-btn--primary"
                  onClick={() => window.location.reload()}
                >
                  <RefreshCw size={15} /> Retry
                </button>
              </div>
            ) : displayedCategories.length === 0 ? (
              <div className="gvh-state-box">
                <p>No categories currently available.</p>
              </div>
            ) : (
              <div className="gvh-cat-grid">
                {displayedCategories.map((cat) => {
                  const Icon = getCategoryIcon(cat.name);
                  const count =
                    cat.products_count ?? productCountByCategory[cat.id] ?? 0;
                  return (
                    <Link
                      key={cat.id}
                      to={`/products?category=${cat.id}`}
                      className="gvh-cat-card"
                    >
                      <div className="gvh-cat-icon-box" aria-hidden="true">
                        <Icon size={24} strokeWidth={1.9} />
                      </div>
                      <h3 className="gvh-cat-name">{cat.name}</h3>
                      <span className="gvh-cat-count">
                        {count} {count === 1 ? "item" : "items"}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </section>

        {/* 2.5. SPECIAL OFFERS — OFFER-APPLIED PRODUCTS */}
        {offeredProducts.length > 0 && (
          <section className="gvh-section gvh-section--white" aria-label="Special Offer Products">
            <div className="gvh-container">
              <div className="gvh-section-head">
                <div>
                  <span className="gvh-eyebrow" style={{ color: "#b91c1c" }}>
                    Limited-Time Deals
                  </span>
                  <h2 className="gvh-section-title" style={{ display: "inline-flex", alignItems: "center", gap: "10px" }}>
                    <Sparkles size={22} color="#b91c1c" aria-hidden="true" />
                    <span>Special Offer Products ({offeredProducts.length})</span>
                  </h2>
                </div>
                <Link to="/products" className="gvh-btn gvh-btn--muted">
                  <span>View All Deals</span>
                  <ArrowRight size={15} aria-hidden="true" />
                </Link>
              </div>

              <div className="gvh-prod-grid">
                {offeredProducts.map(({ product: prod, offer }) => (
                  <HomeProductCard
                    key={prod.id}
                    product={prod}
                    offer={offer}
                    onSelectVariant={setVariantProduct}
                  />
                ))}
              </div>
            </div>
          </section>
        )}

        {/* 3. FEATURED PRODUCTS */}
        <section className="gvh-section gvh-section--surface">
          <div className="gvh-container">
            <div className="gvh-section-head">
              <div>
                <span className="gvh-eyebrow">Fresh Harvest</span>
                <h2 className="gvh-section-title">Featured Products</h2>
              </div>

              {filterCategories.length > 0 && (
                <div className="gvh-filter-pills" role="tablist" aria-label="Filter featured products">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={selectedCategoryTab === "all"}
                    className={`gvh-pill-tab ${
                      selectedCategoryTab === "all" ? "is-active" : ""
                    }`}
                    onClick={() => setSelectedCategoryTab("all")}
                  >
                    All
                  </button>
                  {filterCategories.map((cat) => {
                    const isActive = selectedCategoryTab === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        className={`gvh-pill-tab ${isActive ? "is-active" : ""}`}
                        onClick={() => setSelectedCategoryTab(cat.id)}
                      >
                        {cat.name}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {loadingProducts ? (
              <div className="gvh-prod-grid">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="gvh-skeleton gvh-skeleton--prod" />
                ))}
              </div>
            ) : errorProducts ? (
              <div className="gvh-state-box">
                <p>{errorProducts}</p>
                <button
                  type="button"
                  className="gvh-btn gvh-btn--primary"
                  onClick={() => window.location.reload()}
                >
                  <RefreshCw size={15} /> Retry
                </button>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="gvh-state-box">
                <p>No products found in this category.</p>
                <Link to="/products" className="gvh-btn gvh-btn--primary">
                  Browse All Products
                </Link>
              </div>
            ) : (
              <div className="gvh-prod-grid">
                {filteredProducts.slice(0, 8).map((prod) => (
                  <HomeProductCard
                    key={prod.id}
                    product={prod}
                    onSelectVariant={setVariantProduct}
                  />
                ))}
              </div>
            )}
          </div>
        </section>

        {/* 4. PROMO BANNER */}
        <section className="gvh-section gvh-section--white">
          <div className="gvh-container">
            <div className="gvh-promo-banner">
              <div>
                <span className="gvh-promo-pill">
                  <Sparkles size={13} aria-hidden="true" />
                  <span>{activeOffers.length > 0 ? "Live Automatic Offer" : "Seasonal Harvest Special"}</span>
                </span>
                <h2 className="gvh-promo-title">
                  {activeOffers.length > 0
                    ? activeOffers[0].name
                    : "Get 20% Off Your First Farm Box Subscription"}
                </h2>
                <p className="gvh-promo-desc">
                  {activeOffers.length > 0 && activeOffers[0].description
                    ? activeOffers[0].description
                    : "Curated weekly selections of seasonal vegetables, orchard fruits, and farm-fresh produce delivered right to your doorstep with zero delivery fees."}
                </p>
                <div className="gvh-promo-actions">
                  <Link to="/products" className="gvh-btn gvh-btn--light">
                    <span>{activeOffers.length > 0 ? "Shop Offer Now" : "Claim Offer Now"}</span>
                  </Link>
                  {activeOffers.length > 0 ? (
                    <span className="gvh-promo-code">
                      Auto-applied:{" "}
                      <strong>
                        {activeOffers[0].discount_type === "percentage"
                          ? `${activeOffers[0].discount_value}% OFF`
                          : `₹${activeOffers[0].discount_value} OFF`}
                      </strong>
                    </span>
                  ) : (
                    <span className="gvh-promo-code">
                      Use code: <strong>HARVEST20</strong>
                    </span>
                  )}
                </div>
              </div>

              <div className="gvh-promo-media">
                <img
                  src="https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=900&q=80"
                  alt="Curated wooden weekly farm harvest box"
                  className="gvh-promo-img"
                  loading="lazy"
                />
                <div className="gvh-promo-price-tag">
                  <span className="gvh-promo-price-label">Weekly Farm Box</span>
                  <div className="gvh-promo-price-values">
                    <strong>₹799</strong>
                    <s>₹999</s>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 5. WHY CHOOSE US */}
        <section id="traceability" className="gvh-section gvh-section--surface">
          <div className="gvh-container">
            <div
              id="about"
              className="gvh-section-head gvh-section-head--center"
            >
              <span className="gvh-eyebrow">The Green Village Standard</span>
              <h2 className="gvh-section-title">Why Choose Us</h2>
              <p className="gvh-section-desc-center">
                We bridge the gap between conscientious farmers and mindful
                consumers through complete transparency and absolute quality.
              </p>
            </div>

            <div className="gvh-why-grid">
              <div className="gvh-why-card">
                <div className="gvh-why-icon-box" aria-hidden="true">
                  <ShieldCheck size={24} />
                </div>
                <h3>Trusted Products</h3>
                <p>
                  Sourced exclusively from verified organic farms practicing
                  sustainable regenerative agriculture.
                </p>
              </div>

              <div className="gvh-why-card">
                <div className="gvh-why-icon-box" aria-hidden="true">
                  <MousePointerClick size={24} />
                </div>
                <h3>Easy Ordering</h3>
                <p>
                  Seamless web experience with instant cart management and
                  flexible checkout options.
                </p>
              </div>

              <div className="gvh-why-card">
                <div className="gvh-why-icon-box" aria-hidden="true">
                  <Lock size={24} />
                </div>
                <h3>Secure Payment</h3>
                <p>
                  Protected transactions with Razorpay UPI, cards, and Cash on
                  Delivery for complete privacy.
                </p>
              </div>

              <div className="gvh-why-card">
                <div className="gvh-why-icon-box" aria-hidden="true">
                  <Truck size={24} />
                </div>
                <h3>Reliable Delivery</h3>
                <p>
                  Temperature-controlled cold chain logistics ensuring peak
                  freshness upon arrival.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* 6. TESTIMONIALS */}
        <section className="gvh-section gvh-section--white">
          <div className="gvh-container">
            <div className="gvh-section-head">
              <div>
                <span className="gvh-eyebrow">Testimonials</span>
                <h2 className="gvh-section-title">What Our Customers Say</h2>
              </div>
              <div className="gvh-rating-summary">
                <div className="gvh-stars" aria-label="4.9 out of 5 stars">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Star key={i} size={16} fill="#eab308" stroke="#eab308" />
                  ))}
                </div>
                <span>4.9 / 5.0 Overall Rating</span>
              </div>
            </div>

            <div className="gvh-testi-grid">
              {TESTIMONIALS.map((item) => (
                <article key={item.initials} className="gvh-testi-card">
                  <div className="gvh-stars" aria-hidden="true">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star key={i} size={15} fill="#eab308" stroke="#eab308" />
                    ))}
                  </div>
                  <p className="gvh-testi-quote">“{item.quote}”</p>
                  <div className="gvh-testi-author">
                    <div className="gvh-testi-avatar" aria-hidden="true">
                      {item.initials}
                    </div>
                    <div className="gvh-testi-author-info">
                      <strong>{item.name}</strong>
                      <span>{item.role}</span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />

      {variantProduct && (
        <VariantPickerModal
          product={variantProduct}
          offers={activeOffers}
          onClose={() => setVariantProduct(null)}
        />
      )}
    </div>
  );
}
