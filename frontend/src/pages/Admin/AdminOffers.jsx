import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Tag,
  X,
  AlertCircle,
  Loader2,
  RefreshCw,
  CheckCircle2,
  Clock,
  Globe,
  FolderTree,
  Package,
  PauseCircle,
  Sparkles,
} from "lucide-react";
import {
  getAdminOffers,
  createAdminOffer,
  updateAdminOffer,
  deleteAdminOffer,
} from "../../services/marketingService";
import { getCategories, getProducts } from "../../services/productService";
import "./AdminMarketing.css";

function toLocalInput(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function defaultWindow() {
  const now = new Date();
  const end = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  return {
    start_date: toLocalInput(now.toISOString()),
    end_date: toLocalInput(end.toISOString()),
  };
}

function parseErr(err) {
  const data = err?.response?.data;
  if (!data) return err?.message || "Operation failed.";
  if (typeof data === "string") return data;
  if (data.detail) return data.detail;
  const firstKey = Object.keys(data)[0];
  if (firstKey) {
    const val = data[firstKey];
    return `${firstKey}: ${Array.isArray(val) ? val[0] : val}`;
  }
  return "Operation failed.";
}

function getOfferStatusInfo(offer) {
  const now = Date.now();
  const start = new Date(offer.start_date).getTime();
  const end = new Date(offer.end_date).getTime();
  if (!offer.is_active) return { key: "inactive", label: "Inactive" };
  if (offer.is_live || (now >= start && now <= end)) return { key: "live", label: "Live" };
  if (now < start) return { key: "scheduled", label: "Scheduled" };
  return { key: "expired", label: "Expired" };
}

const EMPTY_FORM = () => ({
  name: "",
  description: "",
  discount_type: "percentage",
  discount_value: "",
  applicable_type: "all_products",
  minimum_order_amount: "0",
  maximum_discount: "",
  ...defaultWindow(),
  is_active: true,
  product_ids: [],
  category_ids: [],
});

export default function AdminOffers() {
  const [offers, setOffers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("");
  const [scopeFilter, setScopeFilter] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadOffers = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const data = await getAdminOffers({
        search,
        is_active: activeFilter,
        applicable_type: scopeFilter,
      });
      setOffers(Array.isArray(data) ? data : data?.results || []);
    } catch (err) {
      setError(parseErr(err));
    } finally {
      setLoading(false);
    }
  }, [search, activeFilter, scopeFilter]);

  useEffect(() => {
    loadOffers();
  }, [loadOffers]);

  useEffect(() => {
    Promise.all([getCategories(), getProducts({ page: 1 })])
      .then(([cats, prods]) => {
        setCategories(Array.isArray(cats) ? cats : []);
        setProducts(prods?.results || []);
      })
      .catch(() => {});
  }, []);

  const stats = useMemo(() => {
    let live = 0;
    let scheduled = 0;
    let inactive = 0;
    offers.forEach((o) => {
      const s = getOfferStatusInfo(o).key;
      if (s === "live") live += 1;
      else if (s === "scheduled") scheduled += 1;
      else if (s === "inactive") inactive += 1;
    });
    return { total: offers.length, live, scheduled, inactive };
  }, [offers]);

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM());
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (offer) => {
    setEditing(offer);
    setForm({
      name: offer.name || "",
      description: offer.description || "",
      discount_type: offer.discount_type || "percentage",
      discount_value: String(offer.discount_value ?? ""),
      applicable_type: offer.applicable_type || "all_products",
      minimum_order_amount: String(offer.minimum_order_amount ?? "0"),
      maximum_discount: offer.maximum_discount ?? "",
      start_date: toLocalInput(offer.start_date),
      end_date: toLocalInput(offer.end_date),
      is_active: Boolean(offer.is_active),
      product_ids: (offer.products_detail || []).map((p) => p.id),
      category_ids: (offer.categories_detail || []).map((c) => c.id),
    });
    setFormError("");
    setModalOpen(true);
  };

  const toggleActive = async (offer) => {
    try {
      await updateAdminOffer(offer.id, { is_active: !offer.is_active });
      showToast(`"${offer.name}" ${!offer.is_active ? "activated" : "paused"}.`);
      await loadOffers();
    } catch (err) {
      showToast(parseErr(err), "error");
    }
  };

  const toggleId = (field, id) => {
    setForm((prev) => {
      const exists = prev[field].includes(id);
      return {
        ...prev,
        [field]: exists ? prev[field].filter((x) => x !== id) : [...prev[field], id],
      };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError("");
    const payload = {
      name: form.name.trim(),
      description: form.description.trim(),
      discount_type: form.discount_type,
      discount_value: form.discount_value,
      applicable_type: form.applicable_type,
      minimum_order_amount: form.minimum_order_amount || "0",
      maximum_discount: form.maximum_discount ? form.maximum_discount : null,
      start_date: new Date(form.start_date).toISOString(),
      end_date: new Date(form.end_date).toISOString(),
      is_active: Boolean(form.is_active),
      product_ids: form.applicable_type === "specific_products" ? form.product_ids : [],
      category_ids: form.applicable_type === "categories" ? form.category_ids : [],
    };
    try {
      setSaving(true);
      if (editing) {
        await updateAdminOffer(editing.id, payload);
        showToast(`Offer "${payload.name}" updated.`);
      } else {
        await createAdminOffer(payload);
        showToast(`Offer "${payload.name}" created.`);
      }
      setModalOpen(false);
      await loadOffers();
    } catch (err) {
      setFormError(parseErr(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      await deleteAdminOffer(deleteTarget.id);
      showToast(`Offer "${deleteTarget.name}" deleted.`);
      setDeleteTarget(null);
      await loadOffers();
    } catch (err) {
      showToast(parseErr(err), "error");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const renderScopePill = (offer) => {
    if (offer.applicable_type === "categories") {
      return (
        <span className="gva-scope-pill">
          <FolderTree size={13} />
          {(offer.categories_detail || []).length} Categories
        </span>
      );
    }
    if (offer.applicable_type === "specific_products") {
      return (
        <span className="gva-scope-pill">
          <Package size={13} />
          {(offer.products_detail || []).length} Products
        </span>
      );
    }
    return (
      <span className="gva-scope-pill">
        <Globe size={13} />
        Store-wide
      </span>
    );
  };

  const previewLabel = form.discount_value
    ? form.discount_type === "percentage"
      ? `${form.discount_value}% OFF${form.maximum_discount ? ` (up to ₹${form.maximum_discount})` : ""}`
      : `₹${form.discount_value} OFF per unit`
    : "Enter discount value to preview";

  return (
    <div className="gva-mkt">
      {/* Header */}
      <header className="gva-mkt-header">
        <div className="gva-mkt-title-wrap">
          <div className="gva-mkt-title-row">
            <div className="gva-mkt-title-icon">
              <Tag size={19} />
            </div>
            <h1 className="gva-mkt-title">Automatic Offers</h1>
          </div>
          <p className="gva-mkt-subtitle">
            Manage store-wide, category, and product-level promotions applied automatically at checkout.
          </p>
        </div>

        <div className="gva-mkt-header-actions">
          <button type="button" className="gva-btn gva-btn--secondary" onClick={loadOffers}>
            <RefreshCw size={15} /> Refresh
          </button>
          <button type="button" className="gva-btn gva-btn--primary" onClick={openCreate}>
            <Plus size={16} /> New Offer
          </button>
        </div>
      </header>

      {/* KPI Strip */}
      <section className="gva-kpi-grid" aria-label="Offers summary">
        <div className="gva-kpi-card">
          <div>
            <div className="gva-kpi-label">Total Offers</div>
            <div className="gva-kpi-value">{stats.total}</div>
          </div>
          <div className="gva-kpi-icon gva-kpi-icon--slate">
            <Tag size={20} />
          </div>
        </div>
        <div className="gva-kpi-card">
          <div>
            <div className="gva-kpi-label">Live Right Now</div>
            <div className="gva-kpi-value">{stats.live}</div>
          </div>
          <div className="gva-kpi-icon gva-kpi-icon--green">
            <CheckCircle2 size={20} />
          </div>
        </div>
        <div className="gva-kpi-card">
          <div>
            <div className="gva-kpi-label">Scheduled</div>
            <div className="gva-kpi-value">{stats.scheduled}</div>
          </div>
          <div className="gva-kpi-icon gva-kpi-icon--blue">
            <Clock size={20} />
          </div>
        </div>
        <div className="gva-kpi-card">
          <div>
            <div className="gva-kpi-label">Inactive / Paused</div>
            <div className="gva-kpi-value">{stats.inactive}</div>
          </div>
          <div className="gva-kpi-icon gva-kpi-icon--amber">
            <PauseCircle size={20} />
          </div>
        </div>
      </section>

      {/* Toolbar */}
      <div className="gva-toolbar">
        <div className="gva-toolbar-left">
          <div className="gva-search-wrap">
            <Search size={16} className="gva-search-icon" />
            <input
              type="text"
              className="gva-search-input"
              placeholder="Search offers by name or description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="gva-filter-pills" role="tablist" aria-label="Filter by status">
            {[
              { value: "", label: "All" },
              { value: "true", label: "Active" },
              { value: "false", label: "Inactive" },
            ].map((pill) => (
              <button
                key={pill.label}
                type="button"
                role="tab"
                aria-selected={activeFilter === pill.value}
                className={`gva-pill-btn ${activeFilter === pill.value ? "is-active" : ""}`}
                onClick={() => setActiveFilter(pill.value)}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <select
            className="gva-select"
            value={scopeFilter}
            onChange={(e) => setScopeFilter(e.target.value)}
            aria-label="Filter by scope"
          >
            <option value="">All Scopes</option>
            <option value="all_products">Store-wide</option>
            <option value="categories">Categories</option>
            <option value="specific_products">Specific Products</option>
          </select>
        </div>
      </div>

      {error && (
        <div className="gva-alert-err" role="alert">
          <AlertCircle size={17} /> {error}
        </div>
      )}

      {/* Table Card */}
      <section className="gva-table-card">
        <div className="gva-table-scroll">
          <table className="gva-table">
            <thead>
              <tr>
                <th>Offer</th>
                <th>Discount</th>
                <th>Scope</th>
                <th>Schedule</th>
                <th>Status</th>
                <th>Active</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ padding: "44px", textAlign: "center", color: "#64748b" }}>
                    <Loader2 size={20} className="gv-spin" style={{ verticalAlign: "middle", marginRight: "8px" }} />
                    Loading offers...
                  </td>
                </tr>
              ) : offers.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="gva-empty">
                      <div className="gva-empty-icon">
                        <Tag size={26} />
                      </div>
                      <h3>No offers found</h3>
                      <p>Create your first automatic offer to boost conversions without requiring a promo code.</p>
                      <button type="button" className="gva-btn gva-btn--primary" onClick={openCreate}>
                        <Plus size={16} /> Create Offer
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                offers.map((offer) => {
                  const statusInfo = getOfferStatusInfo(offer);
                  return (
                    <tr key={offer.id}>
                      <td>
                        <div className="gva-name-cell">{offer.name}</div>
                        {offer.description && <div className="gva-desc-cell">{offer.description}</div>}
                      </td>
                      <td>
                        <span className="gva-discount-badge">
                          {offer.discount_type === "percentage"
                            ? `${offer.discount_value}% OFF`
                            : `₹${offer.discount_value} OFF`}
                        </span>
                        <div className="gva-sub-meta">
                          {Number(offer.minimum_order_amount) > 0
                            ? `Min ₹${offer.minimum_order_amount}`
                            : "No min order"}
                          {offer.maximum_discount ? ` · Cap ₹${offer.maximum_discount}` : ""}
                        </div>
                      </td>
                      <td>{renderScopePill(offer)}</td>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: "12.5px", color: "#1e293b" }}>
                          {new Date(offer.start_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                        </div>
                        <div className="gva-sub-meta">
                          to {new Date(offer.end_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                        </div>
                      </td>
                      <td>
                        <span className={`gva-status-badge gva-status-badge--${statusInfo.key}`}>
                          <span className="gva-status-dot" />
                          {statusInfo.label}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`gva-toggle ${offer.is_active ? "is-on" : ""}`}
                          onClick={() => toggleActive(offer)}
                          aria-label={`Toggle ${offer.name} active`}
                          title={offer.is_active ? "Click to pause" : "Click to activate"}
                        />
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div className="gva-actions">
                          <button
                            type="button"
                            className="gva-icon-btn"
                            onClick={() => openEdit(offer)}
                            title="Edit offer"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            className="gva-icon-btn gva-icon-btn--danger"
                            onClick={() => setDeleteTarget(offer)}
                            title="Delete offer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="gva-modal-overlay" role="presentation">
          <form className="gva-modal" onSubmit={handleSave} role="dialog" aria-modal="true">
            <div className="gva-modal-head">
              <div>
                <h2>{editing ? "Edit Offer" : "Create Automatic Offer"}</h2>
                <p>Configure discount rules, eligibility window, and target products.</p>
              </div>
              <button type="button" className="gva-icon-btn" onClick={() => setModalOpen(false)} aria-label="Close">
                <X size={18} />
              </button>
            </div>

            <div className="gva-modal-body">
              {formError && (
                <div className="gva-alert-err">
                  <AlertCircle size={16} /> {formError}
                </div>
              )}

              <div className="gva-preview-chip">
                <div style={{ display: "inline-flex", alignItems: "center", gap: "8px" }}>
                  <Sparkles size={16} color="#15803d" />
                  <strong>{form.name || "Untitled Offer"}</strong>
                </div>
                <span>{previewLabel}</span>
              </div>

              <div className="gva-field">
                <label htmlFor="offer-name">Offer Name</label>
                <input
                  id="offer-name"
                  required
                  placeholder="e.g. Weekend Organic Produce Sale"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                />
              </div>

              <div className="gva-field">
                <label htmlFor="offer-desc">Description</label>
                <textarea
                  id="offer-desc"
                  rows={2}
                  placeholder="Shown to shoppers and admins for quick context..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <div className="gva-field-grid">
                <div className="gva-field">
                  <label htmlFor="offer-type">Discount Type</label>
                  <select
                    id="offer-type"
                    value={form.discount_type}
                    onChange={(e) => setForm({ ...form, discount_type: e.target.value })}
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (₹ per unit)</option>
                  </select>
                </div>

                <div className="gva-field">
                  <label htmlFor="offer-val">Discount Value</label>
                  <input
                    id="offer-val"
                    required
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder={form.discount_type === "percentage" ? "e.g. 15" : "e.g. 25"}
                    value={form.discount_value}
                    onChange={(e) => setForm({ ...form, discount_value: e.target.value })}
                  />
                </div>
              </div>

              <div className="gva-field-grid">
                <div className="gva-field">
                  <label htmlFor="offer-min">Minimum Order Amount (₹)</label>
                  <input
                    id="offer-min"
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.minimum_order_amount}
                    onChange={(e) => setForm({ ...form, minimum_order_amount: e.target.value })}
                  />
                </div>

                <div className="gva-field">
                  <label htmlFor="offer-cap">Maximum Discount Cap (₹)</label>
                  <input
                    id="offer-cap"
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder="Optional aggregate cap"
                    value={form.maximum_discount}
                    onChange={(e) => setForm({ ...form, maximum_discount: e.target.value })}
                  />
                </div>
              </div>

              <div className="gva-field">
                <label htmlFor="offer-scope">Applies To</label>
                <select
                  id="offer-scope"
                  value={form.applicable_type}
                  onChange={(e) => setForm({ ...form, applicable_type: e.target.value })}
                >
                  <option value="all_products">Store-wide (All Products)</option>
                  <option value="categories">Specific Categories</option>
                  <option value="specific_products">Specific Products</option>
                </select>
              </div>

              {form.applicable_type === "categories" && (
                <div className="gva-field">
                  <label>Select Categories ({form.category_ids.length} selected)</label>
                  <div className="gva-checklist">
                    {categories.map((cat) => (
                      <label key={cat.id} className="gva-check-item">
                        <input
                          type="checkbox"
                          checked={form.category_ids.includes(cat.id)}
                          onChange={() => toggleId("category_ids", cat.id)}
                        />
                        <span>{cat.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              {form.applicable_type === "specific_products" && (
                <div className="gva-field">
                  <label>Select Products ({form.product_ids.length} selected)</label>
                  <div className="gva-checklist">
                    {products.map((prod) => (
                      <label key={prod.id} className="gva-check-item">
                        <input
                          type="checkbox"
                          checked={form.product_ids.includes(prod.id)}
                          onChange={() => toggleId("product_ids", prod.id)}
                        />
                        <span>{prod.name}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}

              <div className="gva-field-grid">
                <div className="gva-field">
                  <label htmlFor="offer-start">Start Date &amp; Time</label>
                  <input
                    id="offer-start"
                    required
                    type="datetime-local"
                    value={form.start_date}
                    onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                  />
                </div>
                <div className="gva-field">
                  <label htmlFor="offer-end">End Date &amp; Time</label>
                  <input
                    id="offer-end"
                    required
                    type="datetime-local"
                    value={form.end_date}
                    onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                  />
                </div>
              </div>

              <div className="gva-switch-row">
                <label className="gva-switch-label">
                  <input
                    type="checkbox"
                    checked={form.is_active}
                    onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                  />
                  Enable immediately during scheduled window
                </label>
              </div>
            </div>

            <div className="gva-modal-foot">
              <button type="button" className="gva-btn gva-btn--secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" disabled={saving} className="gva-btn gva-btn--primary">
                {saving ? <Loader2 size={15} className="gv-spin" /> : null}
                <span>{saving ? "Saving..." : editing ? "Save Changes" : "Create Offer"}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="gva-modal-overlay" role="presentation">
          <div className="gva-modal gva-modal--sm" role="dialog" aria-modal="true">
            <div className="gva-modal-head">
              <h2>Delete Offer?</h2>
              <button type="button" className="gva-icon-btn" onClick={() => setDeleteTarget(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="gva-modal-body">
              <p style={{ margin: 0, fontSize: "14px", color: "#475569", lineHeight: 1.55 }}>
                Are you sure you want to permanently delete <strong>{deleteTarget.name}</strong>? Orders already placed will keep their discount snapshot.
              </p>
            </div>
            <div className="gva-modal-foot">
              <button type="button" className="gva-btn gva-btn--secondary" onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button type="button" disabled={deleting} className="gva-btn gva-btn--danger" onClick={handleDelete}>
                {deleting ? "Deleting..." : "Delete Offer"}
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`gva-mkt-toast ${toast.type === "error" ? "is-error" : ""}`} role="status">
          {toast.type === "error" ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
