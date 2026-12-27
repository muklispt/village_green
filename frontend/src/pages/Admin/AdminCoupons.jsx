import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Plus,
  Search,
  Edit2,
  Trash2,
  Ticket,
  X,
  AlertCircle,
  Loader2,
  RefreshCw,
  Eye,
  Copy,
  CheckCircle2,
  Sparkles,
  Users,
  BarChart3,
} from "lucide-react";
import {
  getAdminCoupons,
  createAdminCoupon,
  updateAdminCoupon,
  deleteAdminCoupon,
  getCouponUsages,
} from "../../services/marketingService";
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
  const end = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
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

function getCouponStatusInfo(c) {
  const now = Date.now();
  const start = new Date(c.start_date).getTime();
  const end = new Date(c.end_date).getTime();
  if (!c.is_active) return { key: "inactive", label: "Inactive" };
  if (c.is_within_window || (now >= start && now <= end)) return { key: "live", label: "Active" };
  if (now < start) return { key: "scheduled", label: "Scheduled" };
  return { key: "expired", label: "Expired" };
}

const EMPTY_FORM = () => ({
  code: "",
  description: "",
  discount_type: "percentage",
  discount_value: "",
  minimum_order_amount: "0",
  maximum_discount: "",
  usage_limit: "",
  usage_limit_per_customer: "",
  ...defaultWindow(),
  is_active: true,
  first_order_only: false,
});

export default function AdminCoupons() {
  const [coupons, setCoupons] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);

  const [search, setSearch] = useState("");
  const [activeFilter, setActiveFilter] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM());
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const [usagesTarget, setUsagesTarget] = useState(null);
  const [usages, setUsages] = useState([]);
  const [usagesLoading, setUsagesLoading] = useState(false);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadCoupons = useCallback(async () => {
    try {
      setLoading(true);
      setError("");
      const data = await getAdminCoupons({ search, is_active: activeFilter });
      setCoupons(Array.isArray(data) ? data : data?.results || []);
    } catch (err) {
      setError(parseErr(err));
    } finally {
      setLoading(false);
    }
  }, [search, activeFilter]);

  useEffect(() => {
    loadCoupons();
  }, [loadCoupons]);

  const stats = useMemo(() => {
    let active = 0;
    let totalRedemptions = 0;
    let firstOrder = 0;
    coupons.forEach((c) => {
      if (getCouponStatusInfo(c).key === "live") active += 1;
      totalRedemptions += Number(c.used_count) || 0;
      if (c.first_order_only) firstOrder += 1;
    });
    return { total: coupons.length, active, totalRedemptions, firstOrder };
  }, [coupons]);

  const copyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      showToast(`Copied "${code}" to clipboard.`);
    } catch {
      showToast("Could not copy code.", "error");
    }
  };

  const toggleActive = async (coupon) => {
    try {
      await updateAdminCoupon(coupon.id, { is_active: !coupon.is_active });
      showToast(`Coupon "${coupon.code}" ${!coupon.is_active ? "activated" : "paused"}.`);
      await loadCoupons();
    } catch (err) {
      showToast(parseErr(err), "error");
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM());
    setFormError("");
    setModalOpen(true);
  };

  const openEdit = (coupon) => {
    setEditing(coupon);
    setForm({
      code: coupon.code || "",
      description: coupon.description || "",
      discount_type: coupon.discount_type || "percentage",
      discount_value: String(coupon.discount_value ?? ""),
      minimum_order_amount: String(coupon.minimum_order_amount ?? "0"),
      maximum_discount: coupon.maximum_discount ?? "",
      usage_limit: coupon.usage_limit ?? "",
      usage_limit_per_customer: coupon.usage_limit_per_customer ?? "",
      start_date: toLocalInput(coupon.start_date),
      end_date: toLocalInput(coupon.end_date),
      is_active: Boolean(coupon.is_active),
      first_order_only: Boolean(coupon.first_order_only),
    });
    setFormError("");
    setModalOpen(true);
  };

  const openUsages = async (coupon) => {
    setUsagesTarget(coupon);
    setUsages([]);
    setUsagesLoading(true);
    try {
      const data = await getCouponUsages(coupon.id);
      setUsages(Array.isArray(data) ? data : data?.results || []);
    } catch {
      setUsages([]);
    } finally {
      setUsagesLoading(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError("");
    const payload = {
      code: form.code.trim().toUpperCase(),
      description: form.description.trim(),
      discount_type: form.discount_type,
      discount_value: form.discount_value,
      minimum_order_amount: form.minimum_order_amount || "0",
      maximum_discount:
        form.discount_type === "percentage" && form.maximum_discount
          ? form.maximum_discount
          : null,
      usage_limit: form.usage_limit ? Number(form.usage_limit) : null,
      usage_limit_per_customer: form.usage_limit_per_customer
        ? Number(form.usage_limit_per_customer)
        : null,
      start_date: new Date(form.start_date).toISOString(),
      end_date: new Date(form.end_date).toISOString(),
      is_active: Boolean(form.is_active),
      first_order_only: Boolean(form.first_order_only),
    };
    try {
      setSaving(true);
      if (editing) {
        await updateAdminCoupon(editing.id, payload);
        showToast(`Coupon "${payload.code}" updated.`);
      } else {
        await createAdminCoupon(payload);
        showToast(`Coupon "${payload.code}" created.`);
      }
      setModalOpen(false);
      await loadCoupons();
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
      await deleteAdminCoupon(deleteTarget.id);
      showToast(`Coupon "${deleteTarget.code}" deleted.`);
      setDeleteTarget(null);
      await loadCoupons();
    } catch (err) {
      showToast(parseErr(err), "error");
      setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  const previewLabel = form.discount_value
    ? form.discount_type === "percentage"
      ? `${form.discount_value}% OFF${form.maximum_discount ? ` (up to ₹${form.maximum_discount})` : ""}`
      : `₹${form.discount_value} FLAT OFF`
    : "Configure discount to preview";

  return (
    <div className="gva-mkt">
      {/* Header */}
      <header className="gva-mkt-header">
        <div className="gva-mkt-title-wrap">
          <div className="gva-mkt-title-row">
            <div className="gva-mkt-title-icon">
              <Ticket size={19} />
            </div>
            <h1 className="gva-mkt-title">Discount Coupons</h1>
          </div>
          <p className="gva-mkt-subtitle">
            Create promo codes, enforce global or per-customer usage caps, and inspect redemption history.
          </p>
        </div>

        <div className="gva-mkt-header-actions">
          <button type="button" className="gva-btn gva-btn--secondary" onClick={loadCoupons}>
            <RefreshCw size={15} /> Refresh
          </button>
          <button type="button" className="gva-btn gva-btn--primary" onClick={openCreate}>
            <Plus size={16} /> New Coupon
          </button>
        </div>
      </header>

      {/* KPI Strip */}
      <section className="gva-kpi-grid" aria-label="Coupons summary">
        <div className="gva-kpi-card">
          <div>
            <div className="gva-kpi-label">Total Coupons</div>
            <div className="gva-kpi-value">{stats.total}</div>
          </div>
          <div className="gva-kpi-icon gva-kpi-icon--slate">
            <Ticket size={20} />
          </div>
        </div>
        <div className="gva-kpi-card">
          <div>
            <div className="gva-kpi-label">Active Now</div>
            <div className="gva-kpi-value">{stats.active}</div>
          </div>
          <div className="gva-kpi-icon gva-kpi-icon--green">
            <CheckCircle2 size={20} />
          </div>
        </div>
        <div className="gva-kpi-card">
          <div>
            <div className="gva-kpi-label">Total Redemptions</div>
            <div className="gva-kpi-value">{stats.totalRedemptions}</div>
          </div>
          <div className="gva-kpi-icon gva-kpi-icon--blue">
            <BarChart3 size={20} />
          </div>
        </div>
        <div className="gva-kpi-card">
          <div>
            <div className="gva-kpi-label">First-Order Codes</div>
            <div className="gva-kpi-value">{stats.firstOrder}</div>
          </div>
          <div className="gva-kpi-icon gva-kpi-icon--amber">
            <Users size={20} />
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
              placeholder="Search promo codes or description..."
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
                <th>Promo Code</th>
                <th>Discount</th>
                <th>Redemptions</th>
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
                    Loading coupons...
                  </td>
                </tr>
              ) : coupons.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    <div className="gva-empty">
                      <div className="gva-empty-icon">
                        <Ticket size={26} />
                      </div>
                      <h3>No coupons found</h3>
                      <p>Create a promo code like HARVEST20 for seasonal campaigns or first-time shoppers.</p>
                      <button type="button" className="gva-btn gva-btn--primary" onClick={openCreate}>
                        <Plus size={16} /> Create Coupon
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                coupons.map((c) => {
                  const statusInfo = getCouponStatusInfo(c);
                  const pct = c.usage_limit ? Math.min(100, Math.round(((c.used_count || 0) / c.usage_limit) * 100)) : 0;
                  const isFull = c.usage_limit && c.used_count >= c.usage_limit;
                  return (
                    <tr key={c.id}>
                      <td>
                        <div>
                          <span className="gva-code-chip">
                            {c.code}
                            <button
                              type="button"
                              className="gva-copy-btn"
                              onClick={() => copyCode(c.code)}
                              title="Copy code"
                              aria-label={`Copy ${c.code}`}
                            >
                              <Copy size={13} />
                            </button>
                          </span>
                        </div>
                        {c.description && <div className="gva-desc-cell">{c.description}</div>}
                        {c.first_order_only && <span className="gva-tag-first">First order only</span>}
                      </td>
                      <td>
                        <span className="gva-discount-badge">
                          {c.discount_type === "percentage"
                            ? `${c.discount_value}% OFF`
                            : `₹${c.discount_value} OFF`}
                        </span>
                        <div className="gva-sub-meta">
                          {Number(c.minimum_order_amount) > 0
                            ? `Min ₹${c.minimum_order_amount}`
                            : "No min order"}
                          {c.maximum_discount ? ` · Cap ₹${c.maximum_discount}` : ""}
                        </div>
                      </td>
                      <td>
                        <div className="gva-usage-wrap">
                          <div className="gva-usage-text">
                            <strong>{c.used_count}</strong> / {c.usage_limit ?? "∞"}
                            {c.usage_limit_per_customer ? ` (${c.usage_limit_per_customer}/user)` : ""}
                          </div>
                          {c.usage_limit ? (
                            <div className="gva-usage-bar">
                              <div
                                className={`gva-usage-fill ${isFull ? "is-full" : ""}`}
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          ) : null}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, fontSize: "12.5px", color: "#1e293b" }}>
                          {new Date(c.start_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                        </div>
                        <div className="gva-sub-meta">
                          to {new Date(c.end_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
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
                          className={`gva-toggle ${c.is_active ? "is-on" : ""}`}
                          onClick={() => toggleActive(c)}
                          aria-label={`Toggle ${c.code} active`}
                          title={c.is_active ? "Click to pause" : "Click to activate"}
                        />
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <div className="gva-actions">
                          <button
                            type="button"
                            className="gva-icon-btn"
                            onClick={() => openUsages(c)}
                            title="View redemptions"
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            type="button"
                            className="gva-icon-btn"
                            onClick={() => openEdit(c)}
                            title="Edit coupon"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            type="button"
                            className="gva-icon-btn gva-icon-btn--danger"
                            onClick={() => setDeleteTarget(c)}
                            title="Delete coupon"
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
                <h2>{editing ? `Edit Coupon — ${editing.code}` : "Create Promo Coupon"}</h2>
                <p>Codes are stored uppercase and validated securely at checkout.</p>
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
                <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", fontFamily: "monospace" }}>
                  <Sparkles size={16} color="#15803d" />
                  <strong>{form.code || "PROMOCODE"}</strong>
                </div>
                <span>{previewLabel}</span>
              </div>

              <div className="gva-field">
                <label htmlFor="coupon-code">Coupon Code</label>
                <input
                  id="coupon-code"
                  required
                  placeholder="e.g. HARVEST20"
                  value={form.code}
                  onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                  style={{ fontFamily: "monospace", letterSpacing: "0.04em", fontWeight: 700 }}
                />
                <span className="gva-field-hint">3–30 characters: letters, digits, &quot;-&quot; or &quot;_&quot;.</span>
              </div>

              <div className="gva-field">
                <label htmlFor="coupon-desc">Description</label>
                <textarea
                  id="coupon-desc"
                  rows={2}
                  placeholder="Internal note or campaign description..."
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                />
              </div>

              <div className="gva-field-grid">
                <div className="gva-field">
                  <label htmlFor="coupon-type">Discount Type</label>
                  <select
                    id="coupon-type"
                    value={form.discount_type}
                    onChange={(e) => setForm({ ...form, discount_type: e.target.value })}
                  >
                    <option value="percentage">Percentage (%)</option>
                    <option value="fixed">Fixed Amount (₹)</option>
                  </select>
                </div>

                <div className="gva-field">
                  <label htmlFor="coupon-val">Discount Value</label>
                  <input
                    id="coupon-val"
                    required
                    type="number"
                    step="0.01"
                    min="0.01"
                    placeholder={form.discount_type === "percentage" ? "e.g. 20" : "e.g. 50"}
                    value={form.discount_value}
                    onChange={(e) => setForm({ ...form, discount_value: e.target.value })}
                  />
                </div>
              </div>

              <div className="gva-field-grid">
                <div className="gva-field">
                  <label htmlFor="coupon-min">Minimum Order Amount (₹)</label>
                  <input
                    id="coupon-min"
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.minimum_order_amount}
                    onChange={(e) => setForm({ ...form, minimum_order_amount: e.target.value })}
                  />
                </div>

                <div className="gva-field">
                  <label htmlFor="coupon-cap">Maximum Discount (₹, % only)</label>
                  <input
                    id="coupon-cap"
                    type="number"
                    step="0.01"
                    min="0.01"
                    disabled={form.discount_type !== "percentage"}
                    placeholder={form.discount_type === "percentage" ? "Optional cap" : "Not applicable for fixed"}
                    value={form.discount_type === "percentage" ? form.maximum_discount : ""}
                    onChange={(e) => setForm({ ...form, maximum_discount: e.target.value })}
                  />
                </div>
              </div>

              <div className="gva-field-grid">
                <div className="gva-field">
                  <label htmlFor="coupon-limit">Global Usage Limit</label>
                  <input
                    id="coupon-limit"
                    type="number"
                    min="1"
                    placeholder="Unlimited"
                    value={form.usage_limit}
                    onChange={(e) => setForm({ ...form, usage_limit: e.target.value })}
                  />
                </div>

                <div className="gva-field">
                  <label htmlFor="coupon-per-user">Per-Customer Limit</label>
                  <input
                    id="coupon-per-user"
                    type="number"
                    min="1"
                    placeholder="Unlimited"
                    value={form.usage_limit_per_customer}
                    onChange={(e) => setForm({ ...form, usage_limit_per_customer: e.target.value })}
                  />
                </div>
              </div>

              <div className="gva-field-grid">
                <div className="gva-field">
                  <label htmlFor="coupon-start">Start Date &amp; Time</label>
                  <input
                    id="coupon-start"
                    required
                    type="datetime-local"
                    value={form.start_date}
                    onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                  />
                </div>
                <div className="gva-field">
                  <label htmlFor="coupon-end">End Date &amp; Time</label>
                  <input
                    id="coupon-end"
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
                  Active
                </label>
                <label className="gva-switch-label">
                  <input
                    type="checkbox"
                    checked={form.first_order_only}
                    onChange={(e) => setForm({ ...form, first_order_only: e.target.checked })}
                  />
                  First order only
                </label>
              </div>
            </div>

            <div className="gva-modal-foot">
              <button type="button" className="gva-btn gva-btn--secondary" onClick={() => setModalOpen(false)}>
                Cancel
              </button>
              <button type="submit" disabled={saving} className="gva-btn gva-btn--primary">
                {saving ? <Loader2 size={15} className="gv-spin" /> : null}
                <span>{saving ? "Saving..." : editing ? "Save Changes" : "Create Coupon"}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Usages Audit Modal */}
      {usagesTarget && (
        <div className="gva-modal-overlay" role="presentation">
          <div className="gva-modal" role="dialog" aria-modal="true">
            <div className="gva-modal-head">
              <div>
                <h2>Redemption History</h2>
                <p>Audit log for promo code <strong>{usagesTarget.code}</strong></p>
              </div>
              <button type="button" className="gva-icon-btn" onClick={() => setUsagesTarget(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="gva-modal-body" style={{ padding: 0 }}>
              {usagesLoading ? (
                <div style={{ padding: "36px", textAlign: "center", color: "#64748b" }}>
                  <Loader2 size={18} className="gv-spin" style={{ verticalAlign: "middle", marginRight: "8px" }} />
                  Loading redemptions...
                </div>
              ) : usages.length === 0 ? (
                <div className="gva-empty" style={{ padding: "36px 20px" }}>
                  <h3>No redemptions yet</h3>
                  <p style={{ margin: 0 }}>This coupon has not been used on any order yet.</p>
                </div>
              ) : (
                <div className="gva-table-scroll">
                  <table className="gva-table" style={{ minWidth: "480px" }}>
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Customer</th>
                        <th>Discount</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {usages.map((u) => (
                        <tr key={u.id}>
                          <td style={{ fontFamily: "monospace", fontWeight: 700 }}>#{u.order_number}</td>
                          <td>{u.customer_email}</td>
                          <td style={{ fontWeight: 700, color: "#15803d" }}>₹{u.discount_amount}</td>
                          <td>
                            <span className={`gva-status-badge gva-status-badge--${u.status === "reserved" ? "live" : "inactive"}`}>
                              <span className="gva-status-dot" />
                              {u.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
            <div className="gva-modal-foot">
              <button type="button" className="gva-btn gva-btn--secondary" onClick={() => setUsagesTarget(null)}>
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="gva-modal-overlay" role="presentation">
          <div className="gva-modal gva-modal--sm" role="dialog" aria-modal="true">
            <div className="gva-modal-head">
              <h2>Delete Coupon?</h2>
              <button type="button" className="gva-icon-btn" onClick={() => setDeleteTarget(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="gva-modal-body">
              <p style={{ margin: 0, fontSize: "14px", color: "#475569", lineHeight: 1.55 }}>
                Delete <strong>{deleteTarget.code}</strong>? Coupons with existing order usage history cannot be deleted and should be paused using the Active toggle instead.
              </p>
            </div>
            <div className="gva-modal-foot">
              <button type="button" className="gva-btn gva-btn--secondary" onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button type="button" disabled={deleting} className="gva-btn gva-btn--danger" onClick={handleDelete}>
                {deleting ? "Deleting..." : "Delete Coupon"}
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
