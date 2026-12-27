import { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import {
  Search,
  RefreshCw,
  AlertCircle,
  ArrowRight,
  ChevronRight,
  ShieldCheck,
  Sparkles,
  Sprout,
  Apple,
  Wheat,
  Milk,
  Droplets,
  Flower2,
  Egg,
  Leaf,
  X,
} from "lucide-react";
import Navbar from "../../components/layout/Navbar";
import Footer from "../../components/layout/Footer";
import {
  getCategories,
  getProducts,
  CATEGORY_FALLBACK_IMAGES,
} from "../../services/productService";
import "./CategoryPage.css";

function getCategoryMeta(name = "") {
  const n = name.toLowerCase();
  if (n.includes("veg") || n.includes("green") || n.includes("leaf")) {
    return {
      Icon: Sprout,
      image: CATEGORY_FALLBACK_IMAGES.vegetables,
      tag: "fresh",
    };
  }
  if (n.includes("fruit") || n.includes("berry") || n.includes("orchard")) {
    return {
      Icon: Apple,
      image: CATEGORY_FALLBACK_IMAGES.fruits,
      tag: "fresh",
    };
  }
  if (n.includes("grain") || n.includes("pulse") || n.includes("rice") || n.includes("wheat")) {
    return {
      Icon: Wheat,
      image: CATEGORY_FALLBACK_IMAGES.grains,
      tag: "organic",
    };
  }
  if (n.includes("dairy") || n.includes("milk") || n.includes("cheese") || n.includes("ghee")) {
    return {
      Icon: Milk,
      image:
        "https://images.unsplash.com/photo-1550583724-b2692b85b150?auto=format&fit=crop&w=800&q=80",
      tag: "artisanal",
    };
  }
  if (n.includes("honey")) {
    return {
      Icon: Droplets,
      image:
        "https://images.unsplash.com/photo-1587049352846-4a222e784d38?auto=format&fit=crop&w=800&q=80",
      tag: "artisanal",
    };
  }
  if (n.includes("oil")) {
    return {
      Icon: Droplets,
      image:
        "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=800&q=80",
      tag: "artisanal",
    };
  }
  if (n.includes("herb") || n.includes("spice") || n.includes("masala")) {
    return {
      Icon: Flower2,
      image:
        "https://images.unsplash.com/photo-1596040033229-a9821ebd058d?auto=format&fit=crop&w=800&q=80",
      tag: "artisanal",
    };
  }
  if (n.includes("egg") || n.includes("poultry")) {
    return {
      Icon: Egg,
      image:
        "https://images.unsplash.com/photo-1582722872445-44dc5f7e3c8f?auto=format&fit=crop&w=800&q=80",
      tag: "fresh",
    };
  }
  if (n.includes("organic")) {
    return {
      Icon: Leaf,
      image: CATEGORY_FALLBACK_IMAGES.organic,
      tag: "organic",
    };
  }
  return {
    Icon: Leaf,
    image: CATEGORY_FALLBACK_IMAGES.default,
    tag: "organic",
  };
}

const FILTER_TABS = [
  { key: "all", label: "All Categories" },
  { key: "organic", label: "Organic" },
  { key: "fresh", label: "Fresh Harvest" },
  { key: "artisanal", label: "Artisanal" },
];

export default function CategoryPage() {
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeFilter, setActiveFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      try {
        setLoading(true);
        setError(null);
        const [catsData, prodsData] = await Promise.all([
          getCategories(),
          getProducts(),
        ]);
        if (isMounted) {
          setCategories(Array.isArray(catsData) ? catsData : []);
          setProducts(prodsData?.results || []);
        }
      } catch {
        if (isMounted) {
          setError(
            "Failed to load agricultural categories. Please verify your connection."
          );
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadData();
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

  const filteredCategories = useMemo(() => {
    const term = searchTerm.toLowerCase().trim();
    return categories.filter((cat) => {
      const meta = getCategoryMeta(cat.name);
      const matchesFilter =
        activeFilter === "all" ||
        meta.tag === activeFilter ||
        cat.name.toLowerCase().includes(activeFilter) ||
        (cat.description || "").toLowerCase().includes(activeFilter);

      if (!matchesFilter) return false;
      if (!term) return true;
      return (
        cat.name.toLowerCase().includes(term) ||
        (cat.description && cat.description.toLowerCase().includes(term))
      );
    });
  }, [categories, searchTerm, activeFilter]);

  return (
    <div className="gvc-page">
      <Navbar />

      <main className="gvc-main">
        <div className="gvc-container">
          {/* Compact Breadcrumb */}
          <nav className="gvc-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <ChevronRight size={13} aria-hidden="true" />
            <Link to="/products">Marketplace</Link>
            <ChevronRight size={13} aria-hidden="true" />
            <strong>Categories</strong>
          </nav>

          {/* Page Header */}
          <header className="gvc-header">
            <div>
              <h1 className="gvc-title">Explore Agricultural Categories</h1>
              <p className="gvc-subtitle">
                Direct from certified sustainable farms to your doorstep. Browse
                our fresh harvests.
              </p>
            </div>
            <div className="gvc-trust-pill">
              <ShieldCheck size={15} aria-hidden="true" />
              <span>100% Traceable &amp; Organic</span>
            </div>
          </header>

          {/* Seasonal Feature Banner */}
          <section className="gvc-banner" aria-label="Seasonal harvest highlight">
            <div className="gvc-banner-content">
              <span className="gvc-banner-pill">
                <Sparkles size={13} aria-hidden="true" />
                <span>Autumn Harvest Special</span>
              </span>
              <h2 className="gvc-banner-title">
                Peak Season Root Vegetables &amp; Honey
              </h2>
              <p className="gvc-banner-desc">
                Discover deeply nourishing seasonal produce harvested at peak
                ripeness by our partner cooperatives across the valley.
              </p>
            </div>
            <Link to="/products" className="gvc-banner-cta">
              <span>Explore Seasonal Picks</span>
              <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </section>

          {/* Search & Filter Toolbar */}
          <div className="gvc-toolbar">
            <div className="gvc-search">
              <Search size={17} className="gvc-search-icon" aria-hidden="true" />
              <input
                type="text"
                className="gvc-search-input"
                placeholder="Search categories (e.g. Honey, Vegetables)..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                aria-label="Search categories"
              />
              {searchTerm && (
                <button
                  type="button"
                  className="gvc-search-clear"
                  onClick={() => setSearchTerm("")}
                  aria-label="Clear search"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="gvc-filter-tabs" role="tablist" aria-label="Filter categories">
              {FILTER_TABS.map((tab) => {
                const isActive = activeFilter === tab.key;
                const label =
                  tab.key === "all"
                    ? `${tab.label} (${categories.length})`
                    : tab.label;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`gvc-filter-tab ${isActive ? "is-active" : ""}`}
                    onClick={() => setActiveFilter(tab.key)}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Categories Grid */}
          {loading ? (
            <div className="gvc-grid">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                <div key={n} className="gvc-skeleton" />
              ))}
            </div>
          ) : error ? (
            <div className="gvc-state-box">
              <AlertCircle size={26} color="#b91c1c" />
              <h3>Could not load categories</h3>
              <p>{error}</p>
              <button
                type="button"
                className="gvc-retry-btn"
                onClick={() => window.location.reload()}
              >
                <RefreshCw size={14} /> Retry
              </button>
            </div>
          ) : filteredCategories.length === 0 ? (
            <div className="gvc-state-box">
              <h3>No categories found</h3>
              <p>
                No agricultural categories matched your current search or filter.
              </p>
              <button
                type="button"
                className="gvc-retry-btn"
                onClick={() => {
                  setSearchTerm("");
                  setActiveFilter("all");
                }}
              >
                Clear Filters
              </button>
            </div>
          ) : (
            <div className="gvc-grid">
              {filteredCategories.map((cat) => {
                const { Icon, image } = getCategoryMeta(cat.name);
                const count =
                  cat.products_count ?? productCountByCategory[cat.id] ?? 0;
                return (
                  <Link
                    key={cat.id}
                    to={`/products?category=${cat.id}`}
                    className="gvc-card"
                    aria-label={`Browse ${cat.name}`}
                  >
                    <div className="gvc-card-media">
                      <img
                        src={cat.image || image}
                        alt={cat.name}
                        className="gvc-card-img"
                        loading="lazy"
                        onError={(e) => {
                          e.target.onerror = null;
                          e.target.src = CATEGORY_FALLBACK_IMAGES.default;
                        }}
                      />
                      <span className="gvc-card-count-pill">
                        {count} {count === 1 ? "item" : "items"}
                      </span>
                    </div>

                    <div className="gvc-card-body">
                      <div className="gvc-card-title-row">
                        <Icon size={17} className="gvc-card-icon" aria-hidden="true" />
                        <h2 className="gvc-card-title">{cat.name}</h2>
                      </div>
                      <p className="gvc-card-desc">
                        {cat.description ||
                          "Sustainably grown produce harvested fresh from local partner farms."}
                      </p>
                      <span className="gvc-card-btn">
                        <span>Browse Category</span>
                        <ArrowRight size={14} aria-hidden="true" />
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}

          {/* Bottom Trust Strip */}
          <section className="gvc-trust-bar" aria-label="Verification standards">
            <div className="gvc-trust-left">
              <div className="gvc-trust-icon-box" aria-hidden="true">
                <ShieldCheck size={22} />
              </div>
              <div className="gvc-trust-copy">
                <strong>Directly Verified Farmer Networks</strong>
                <p>
                  Every category on Green Village is backed by rigorous soil
                  testing, fair trade audits, and transparent supply chain
                  verification.
                </p>
              </div>
            </div>
            <Link to="/#traceability" className="gvc-trust-btn">
              Learn About Our Standards
            </Link>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
