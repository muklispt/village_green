import { useState, useEffect, useMemo, useCallback } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Search,
  SlidersHorizontal,
  Grid3X3,
  List,
  RefreshCw,
  X,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  ShoppingCart,
  Loader2,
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
import { getActiveOffers, getBestOfferForProduct } from "../../services/marketingService";
import "./ProductListingPage.css";

function MarketplaceProductCard({ product, offer, onSelectVariant }) {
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

  const handleAdd = async () => {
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
    <article className="gvm-card">
      <Link to={`/products/${product.id}`} className="gvm-card-media">
        <img
          src={imageUrl}
          alt={product.name}
          className="gvm-card-img"
          loading="lazy"
          onError={(e) => {
            e.target.onerror = null;
            e.target.src =
              "https://images.unsplash.com/photo-1610832958506-aa56368176cf?auto=format&fit=crop&w=600&q=80";
          }}
        />
        <span
          className={`gvm-card-badge ${inStock ? "" : "gvm-card-badge--soldout"}`}
          style={inStock && offer ? { backgroundColor: "#b91c1c" } : undefined}
        >
          {inStock ? (offer ? offer.badgeText : "Organic") : "Sold Out"}
        </span>
      </Link>

      <div className="gvm-card-body">
        <span className="gvm-card-cat">
          {offer ? (
            <span style={{ color: "#b91c1c", fontWeight: 700 }}>{offer.name}</span>
          ) : (
            product.category_name || "Organic Produce"
          )}
        </span>

        <h3 className="gvm-card-title">
          <Link to={`/products/${product.id}`}>{product.name}</Link>
        </h3>

        {product.description && (
          <p className="gvm-card-snippet">
            {product.description.slice(0, 120)}
            {product.description.length > 120 ? "…" : ""}
          </p>
        )}

        <div className="gvm-card-price-row">
          <div className="gvm-price-group">
            {offer ? (
              <>
                <span className="gvm-price" style={{ color: "#156930" }}>
                  ₹{offer.discountedPrice.toFixed(2)}
                </span>
                <span style={{ fontSize: "12px", color: "#8b988e", textDecoration: "line-through" }}>
                  {priceText}
                </span>
              </>
            ) : (
              <span className="gvm-price">{priceText}</span>
            )}
            {unitText && <span className="gvm-unit">{unitText}</span>}
          </div>

          <span className={`gvm-stock ${inStock ? "" : "is-out"}`}>
            {inStock
              ? product.has_variants
                ? "In stock"
                : `${product.stock_quantity} in stock`
              : "Out of stock"}
          </span>
        </div>

        <div className="gvm-card-actions">
          <button
            type="button"
            className="gvm-btn-add"
            onClick={handleAdd}
            disabled={!inStock || isAdding}
            aria-label={`Add ${product.name} to basket`}
          >
            {isAdding ? (
              <Loader2 size={14} className="gv-spin" aria-hidden="true" />
            ) : (
              <ShoppingCart size={14} aria-hidden="true" />
            )}
            <span>{isAdding ? "Adding…" : inStock ? "Add to Cart" : "Out of Stock"}</span>
          </button>
        </div>
      </div>
    </article>
  );
}

export default function ProductListingPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const selectedCategory = searchParams.get("category") || "all";
  const initialSearch = searchParams.get("search") || "";
  const currentPage = parseInt(searchParams.get("page") || "1", 10);

  const [categories, setCategories] = useState([]);
  const [activeOffers, setActiveOffers] = useState([]);
  const [productsData, setProductsData] = useState({
    count: 0,
    next: null,
    previous: null,
    results: [],
  });
  const [searchTerm, setSearchTerm] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch);
  const [sortBy, setSortBy] = useState("newest");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [viewMode, setViewMode] = useState("grid");
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [variantProduct, setVariantProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const setCurrentPage = useCallback(
    (val) => {
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        const newPage = typeof val === "function" ? val(currentPage) : val;
        if (newPage > 1) {
          next.set("page", String(newPage));
        } else {
          next.delete("page");
        }
        return next;
      });
    },
    [currentPage, setSearchParams]
  );

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setSearchParams((prev) => {
        const next = new URLSearchParams(prev);
        if (searchTerm) {
          next.set("search", searchTerm);
        } else {
          next.delete("search");
        }
        next.delete("page");
        return next;
      });
    }, 350);
    return () => clearTimeout(timer);
  }, [searchTerm, setSearchParams]);

  // Fetch categories
  useEffect(() => {
    let isMounted = true;
    async function loadCategories() {
      try {
        const cats = await getCategories();
        if (isMounted) setCategories(Array.isArray(cats) ? cats : []);
      } catch (e) {
        console.error("Failed to load categories", e);
      }
    }
    loadCategories();
    getActiveOffers()
      .then((list) => {
        if (isMounted && Array.isArray(list)) setActiveOffers(list);
      })
      .catch(() => {});
    return () => {
      isMounted = false;
    };
  }, []);

  // Fetch products
  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        setLoading(true);
        const data = await getProducts({
          search: debouncedSearch,
          page: currentPage,
          categoryId: selectedCategory !== "all" ? selectedCategory : undefined,
        });
        if (isMounted) {
          setError(null);
          setProductsData(data);
        }
      } catch {
        if (isMounted) {
          setError(
            "Unable to load marketplace products. Please check your network connection."
          );
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    })();
    return () => {
      isMounted = false;
    };
  }, [debouncedSearch, currentPage, selectedCategory]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    getProducts({
      search: debouncedSearch,
      page: currentPage,
      categoryId: selectedCategory !== "all" ? selectedCategory : undefined,
    })
      .then((data) => setProductsData(data))
      .catch(() =>
        setError(
          "Unable to load marketplace products. Please check your network connection."
        )
      )
      .finally(() => setLoading(false));
  };

  const displayedProducts = useMemo(() => {
    let list = [...(productsData.results || [])];

    if (inStockOnly) {
      list = list.filter((p) => {
        if (p.is_in_stock !== undefined) return Boolean(p.is_in_stock);
        return (Number(p.stock_quantity) || 0) > 0;
      });
    }

    const minVal = minPrice !== "" ? parseFloat(minPrice) : null;
    const maxVal = maxPrice !== "" ? parseFloat(maxPrice) : null;

    if (minVal !== null && !Number.isNaN(minVal)) {
      list = list.filter((p) => (parseFloat(p.price) || 0) >= minVal);
    }
    if (maxVal !== null && !Number.isNaN(maxVal)) {
      list = list.filter((p) => (parseFloat(p.price) || 0) <= maxVal);
    }

    switch (sortBy) {
      case "price-asc":
        list.sort(
          (a, b) => (parseFloat(a.price) || 0) - (parseFloat(b.price) || 0)
        );
        break;
      case "price-desc":
        list.sort(
          (a, b) => (parseFloat(b.price) || 0) - (parseFloat(a.price) || 0)
        );
        break;
      case "name-asc":
        list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
        break;
      case "newest":
      default:
        list.sort(
          (a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)
        );
        break;
    }

    return list;
  }, [productsData.results, inStockOnly, minPrice, maxPrice, sortBy]);

  const handleCategorySelect = (catId) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (catId && catId !== "all") {
        next.set("category", catId);
      } else {
        next.delete("category");
      }
      next.delete("page");
      return next;
    });
  };

  const handleResetFilters = () => {
    setSearchTerm("");
    setDebouncedSearch("");
    setSearchParams({});
    setInStockOnly(false);
    setMinPrice("");
    setMaxPrice("");
    setSortBy("newest");
    setMobileFilterOpen(false);
  };

  const totalCount = productsData.count || 0;
  const pageSize = 10;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const startIdx = totalCount === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const endIdx =
    totalCount === 0 ? 0 : Math.min(totalCount, startIdx + displayedProducts.length - 1);

  return (
    <div className="gvm-page">
      <Navbar />

      <main className="gvm-main">
        <div className="gvm-container">
          {/* Compact Breadcrumb */}
          <nav className="gvm-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <ChevronRight size={13} aria-hidden="true" />
            <strong>Marketplace</strong>
          </nav>

          {/* Compact Header */}
          <header className="gvm-header">
            <h1 className="gvm-title">Direct-from-Farm Harvest</h1>
            <p className="gvm-subtitle">
              Browse certified organic vegetables, heirloom fruits, and artisan
              pantry goods harvested daily from our partner family farms.
            </p>
          </header>

          {/* 2-Column Layout */}
          <div className="gvm-layout">
            {/* Left Filters Sidebar */}
            <aside
              className={`gvm-sidebar ${mobileFilterOpen ? "is-open" : ""}`}
              aria-label="Product filters"
            >
              <div className="gvm-sidebar-head">
                <h2 className="gvm-sidebar-title">
                  <SlidersHorizontal size={16} aria-hidden="true" />
                  <span>Filters</span>
                </h2>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <button
                    type="button"
                    className="gvm-reset-link"
                    onClick={handleResetFilters}
                  >
                    Reset All
                  </button>
                  <button
                    type="button"
                    className="gvm-sidebar-close"
                    onClick={() => setMobileFilterOpen(false)}
                    aria-label="Close filters"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {/* Search Products */}
              <div className="gvm-filter-block">
                <label htmlFor="gvm-search" className="gvm-filter-label">
                  Search Products
                </label>
                <div className="gvm-sidebar-search">
                  <Search
                    size={15}
                    className="gvm-sidebar-search-icon"
                    aria-hidden="true"
                  />
                  <input
                    id="gvm-search"
                    type="text"
                    className="gvm-sidebar-input"
                    placeholder="e.g. Heirloom Tomatoes..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                  />
                  {searchTerm && (
                    <button
                      type="button"
                      className="gvm-search-clear"
                      onClick={() => setSearchTerm("")}
                      aria-label="Clear search"
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
              </div>

              {/* Categories */}
              <div className="gvm-filter-block">
                <span className="gvm-filter-label">Categories</span>
                <div className="gvm-cat-list">
                  <label className="gvm-check-row">
                    <span className="gvm-check-left">
                      <input
                        type="radio"
                        name="gvm-category"
                        checked={selectedCategory === "all"}
                        onChange={() => handleCategorySelect("all")}
                      />
                      <span className="gvm-check-name">All Categories</span>
                    </span>
                    <span className="gvm-check-count">({totalCount})</span>
                  </label>

                  {categories.map((cat) => (
                    <label key={cat.id} className="gvm-check-row">
                      <span className="gvm-check-left">
                        <input
                          type="radio"
                          name="gvm-category"
                          checked={selectedCategory === String(cat.id)}
                          onChange={() => handleCategorySelect(cat.id)}
                        />
                        <span className="gvm-check-name">{cat.name}</span>
                      </span>
                      {typeof cat.products_count === "number" && (
                        <span className="gvm-check-count">
                          ({cat.products_count})
                        </span>
                      )}
                    </label>
                  ))}
                </div>
              </div>

              {/* Price Range */}
              <div className="gvm-filter-block">
                <span className="gvm-filter-label">Price Range (₹)</span>
                <div className="gvm-price-inputs">
                  <input
                    type="number"
                    min="0"
                    className="gvm-price-field"
                    placeholder="Min"
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value)}
                    aria-label="Minimum price"
                  />
                  <span style={{ color: "#7b8a7f" }}>–</span>
                  <input
                    type="number"
                    min="0"
                    className="gvm-price-field"
                    placeholder="Max"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value)}
                    aria-label="Maximum price"
                  />
                </div>
              </div>

              {/* Stock */}
              <div className="gvm-filter-block">
                <span className="gvm-filter-label">Availability</span>
                <label className="gvm-check-row">
                  <span className="gvm-check-left">
                    <input
                      type="checkbox"
                      checked={inStockOnly}
                      onChange={(e) => setInStockOnly(e.target.checked)}
                    />
                    <span className="gvm-check-name">In Stock Only</span>
                  </span>
                </label>
              </div>

              <button
                type="button"
                className="gvm-apply-btn"
                onClick={() => setMobileFilterOpen(false)}
              >
                Done / View Results
              </button>
            </aside>

            {mobileFilterOpen && (
              <div
                className="gvm-backdrop"
                onClick={() => setMobileFilterOpen(false)}
                aria-hidden="true"
              />
            )}

            {/* Right Results Area */}
            <section className="gvm-results">
              {/* Top Toolbar */}
              <div className="gvm-toolbar">
                <div className="gvm-toolbar-left">
                  <button
                    type="button"
                    className="gvm-mobile-filter-btn"
                    onClick={() => setMobileFilterOpen(true)}
                  >
                    <SlidersHorizontal size={15} />
                    <span>Filters</span>
                  </button>

                  <span className="gvm-count-text">
                    Showing{" "}
                    <strong>
                      {startIdx}–{endIdx}
                    </strong>{" "}
                    of <strong>{totalCount}</strong> fresh items
                  </span>
                </div>

                <div className="gvm-toolbar-right">
                  <div className="gvm-sort-wrap">
                    <label htmlFor="gvm-sort" className="gvm-sort-label">
                      Sort by:
                    </label>
                    <select
                      id="gvm-sort"
                      className="gvm-sort-select"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                    >
                      <option value="newest">Featured</option>
                      <option value="price-asc">Price: Low to High</option>
                      <option value="price-desc">Price: High to Low</option>
                      <option value="name-asc">Name: A to Z</option>
                    </select>
                  </div>

                  <div className="gvm-view-toggle" role="group" aria-label="View mode">
                    <button
                      type="button"
                      className={`gvm-view-btn ${viewMode === "grid" ? "is-active" : ""}`}
                      onClick={() => setViewMode("grid")}
                      aria-label="Grid view"
                    >
                      <Grid3X3 size={16} />
                    </button>
                    <button
                      type="button"
                      className={`gvm-view-btn ${viewMode === "list" ? "is-active" : ""}`}
                      onClick={() => setViewMode("list")}
                      aria-label="List view"
                    >
                      <List size={16} />
                    </button>
                  </div>
                </div>
              </div>

              {/* States / Grid */}
              {loading ? (
                <div className="gvm-grid">
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                    <div key={n} className="gvm-skeleton" />
                  ))}
                </div>
              ) : error ? (
                <div className="gvm-state-box">
                  <AlertCircle size={26} color="#b91c1c" />
                  <h3>Could not load products</h3>
                  <p>{error}</p>
                  <button
                    type="button"
                    className="gvm-apply-btn"
                    style={{ width: "auto", padding: "0 20px" }}
                    onClick={handleRetry}
                  >
                    <RefreshCw size={14} /> Retry
                  </button>
                </div>
              ) : displayedProducts.length === 0 ? (
                <div className="gvm-state-box">
                  <h3>No matching farm produce found</h3>
                  <p>
                    {debouncedSearch
                      ? `No products matched "${debouncedSearch}".`
                      : "No products fit the selected filters."}
                  </p>
                  <button
                    type="button"
                    className="gvm-apply-btn"
                    style={{ width: "auto", padding: "0 20px" }}
                    onClick={handleResetFilters}
                  >
                    Clear All Filters
                  </button>
                </div>
              ) : (
                <>
                  <div
                    className={`gvm-grid ${
                      viewMode === "list" ? "gvm-grid--list" : ""
                    }`}
                  >
                    {displayedProducts.map((prod) => (
                      <MarketplaceProductCard
                        key={prod.id}
                        product={prod}
                        offer={getBestOfferForProduct(prod, activeOffers)}
                        onSelectVariant={setVariantProduct}
                      />
                    ))}
                  </div>

                  {/* Pagination */}
                  {totalPages > 1 && (
                    <div className="gvm-pagination-bar" aria-label="Pagination">
                      <span className="gvm-page-meta">
                        Page {currentPage} of {totalPages}
                      </span>

                      <div className="gvm-page-controls">
                        <button
                          type="button"
                          className="gvm-page-btn"
                          onClick={() =>
                            setCurrentPage((p) => Math.max(1, p - 1))
                          }
                          disabled={!productsData.previous && currentPage <= 1}
                        >
                          <ChevronLeft size={15} />
                          <span>Previous</span>
                        </button>

                        {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                          (num) => (
                            <button
                              key={num}
                              type="button"
                              className={`gvm-page-btn ${
                                num === currentPage ? "is-active" : ""
                              }`}
                              onClick={() => setCurrentPage(num)}
                              aria-current={
                                num === currentPage ? "page" : undefined
                              }
                            >
                              {num}
                            </button>
                          )
                        )}

                        <button
                          type="button"
                          className="gvm-page-btn"
                          onClick={() =>
                            setCurrentPage((p) => Math.min(totalPages, p + 1))
                          }
                          disabled={
                            !productsData.next && currentPage >= totalPages
                          }
                        >
                          <span>Next</span>
                          <ChevronRight size={15} />
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        </div>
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
