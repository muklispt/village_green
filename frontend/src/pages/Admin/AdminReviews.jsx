import React, { useState, useEffect, useCallback } from "react";
import {
  Search,
  Star,
  CheckCircle2,
  XCircle,
  Trash2,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  Clock,
  MessageSquare,
} from "lucide-react";
import {
  getAdminReviews,
  getAdminReviewStats,
  updateAdminReviewStatus,
  deleteAdminReview,
} from "../../services/adminService";

function formatDate(dateStr) {
  if (!dateStr) return "—";
  try {
    return new Date(dateStr).toLocaleDateString("en-IN", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch {
    return "—";
  }
}

function StarRow({ rating }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "2px" }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={14}
          fill={n <= rating ? "#eab308" : "none"}
          stroke={n <= rating ? "#eab308" : "#cbd5e1"}
        />
      ))}
    </span>
  );
}

export default function AdminReviews() {
  const [reviews, setReviews] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    approved: 0,
    pending: 0,
    average_rating: null,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [ratingFilter, setRatingFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [hasNext, setHasNext] = useState(false);
  const [hasPrev, setHasPrev] = useState(false);

  const [mutatingId, setMutatingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const loadStats = useCallback(async () => {
    try {
      const data = await getAdminReviewStats();
      setStats(data);
    } catch {
      // Non-blocking
    }
  }, []);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getAdminReviews({
        page,
        search: debouncedSearch,
        status: statusFilter,
        rating: ratingFilter,
      });
      const list = Array.isArray(data) ? data : data?.results || [];
      setReviews(list);
      setTotalCount(typeof data?.count === "number" ? data.count : list.length);
      setHasNext(Boolean(data?.next));
      setHasPrev(Boolean(data?.previous));
    } catch (err) {
      setError(
        err?.response?.data?.detail || "Failed to load customer reviews. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, ratingFilter]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  const showNotice = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: "", message: "" }), 3500);
  };

  const handleToggleApprove = async (review, approve) => {
    setMutatingId(review.id);
    try {
      await updateAdminReviewStatus(review.id, approve);
      showNotice(
        "success",
        approve
          ? `Approved review for "${review.product_name}".`
          : `Hidden review for "${review.product_name}".`
      );
      await Promise.all([loadReviews(), loadStats()]);
    } catch (err) {
      showNotice(
        "error",
        err?.response?.data?.detail || "Could not update review status."
      );
    } finally {
      setMutatingId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setMutatingId(deleteTarget.id);
    try {
      await deleteAdminReview(deleteTarget.id);
      setDeleteTarget(null);
      showNotice("success", "Review deleted permanently.");
      await Promise.all([loadReviews(), loadStats()]);
    } catch (err) {
      showNotice(
        "error",
        err?.response?.data?.detail || "Could not delete review."
      );
    } finally {
      setMutatingId(null);
    }
  };

  const statCards = [
    {
      label: "Total Reviews",
      value: stats.total,
      icon: MessageSquare,
      bg: "#eff6ff",
      color: "#1d4ed8",
    },
    {
      label: "Pending Approval",
      value: stats.pending,
      icon: Clock,
      bg: "#fefce8",
      color: "#a16207",
    },
    {
      label: "Approved & Live",
      value: stats.approved,
      icon: CheckCircle2,
      bg: "#f0fdf4",
      color: "#15803d",
    },
    {
      label: "Average Rating",
      value: stats.average_rating != null ? `${Number(stats.average_rating).toFixed(1)} / 5` : "—",
      icon: Star,
      bg: "#fff7ed",
      color: "#c2410c",
    },
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
      {/* KPI Row */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: "14px",
        }}
      >
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              style={{
                background: "#fff",
                border: "1px solid #e5e7eb",
                borderRadius: "12px",
                padding: "16px 18px",
                display: "flex",
                alignItems: "center",
                gap: "14px",
              }}
            >
              <div
                style={{
                  width: "42px",
                  height: "42px",
                  borderRadius: "10px",
                  background: card.bg,
                  color: card.color,
                  display: "grid",
                  placeItems: "center",
                  flexShrink: 0,
                }}
              >
                <Icon size={20} />
              </div>
              <div>
                <div style={{ fontSize: "12px", color: "#6b7280", fontWeight: 600 }}>
                  {card.label}
                </div>
                <div style={{ fontSize: "20px", fontWeight: 800, color: "#111827" }}>
                  {card.value}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Feedback Banner */}
      {feedback.message && (
        <div
          style={{
            padding: "10px 14px",
            borderRadius: "8px",
            fontSize: "13px",
            fontWeight: 600,
            background: feedback.type === "error" ? "#fef2f2" : "#f0fdf4",
            color: feedback.type === "error" ? "#b91c1c" : "#15803d",
            border: `1px solid ${feedback.type === "error" ? "#fecaca" : "#bbf7d0"}`,
          }}
        >
          {feedback.message}
        </div>
      )}

      {/* Filters Toolbar */}
      <div
        style={{
          background: "#fff",
          border: "1px solid #e5e7eb",
          borderRadius: "12px",
          padding: "14px 16px",
          display: "flex",
          flexWrap: "wrap",
          gap: "10px",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", gap: "10px", flex: 1, minWidth: "240px" }}>
          <div style={{ position: "relative", flex: "1 1 240px", maxWidth: "360px" }}>
            <Search
              size={15}
              style={{
                position: "absolute",
                left: "11px",
                top: "50%",
                transform: "translateY(-50%)",
                color: "#9ca3af",
              }}
            />
            <input
              type="text"
              placeholder="Search product, customer, or text..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{
                width: "100%",
                height: "38px",
                padding: "0 12px 0 34px",
                borderRadius: "8px",
                border: "1px solid #d1d5db",
                fontSize: "13px",
                outline: "none",
              }}
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by approval status"
            style={{
              height: "38px",
              padding: "0 10px",
              borderRadius: "8px",
              border: "1px solid #d1d5db",
              fontSize: "13px",
              background: "#fff",
            }}
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending Approval</option>
            <option value="approved">Approved</option>
          </select>

          <select
            value={ratingFilter}
            onChange={(e) => {
              setRatingFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by star rating"
            style={{
              height: "38px",
              padding: "0 10px",
              borderRadius: "8px",
              border: "1px solid #d1d5db",
              fontSize: "13px",
              background: "#fff",
            }}
          >
            <option value="all">All Ratings</option>
            <option value="5">5 Stars</option>
            <option value="4">4 Stars</option>
            <option value="3">3 Stars</option>
            <option value="2">2 Stars</option>
            <option value="1">1 Star</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => {
            loadReviews();
            loadStats();
          }}
          style={{
            height: "38px",
            padding: "0 14px",
            borderRadius: "8px",
            border: "1px solid #d1d5db",
            background: "#fff",
            color: "#374151",
            fontSize: "13px",
            fontWeight: 600,
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            cursor: "pointer",
          }}
        >
          <RefreshCw size={14} />
          Refresh
        </button>
      </div>

      {/* Reviews Table */}
      <div
        style={{
          background: "#fff",
          border: "1px solid #e5e7eb",
          borderRadius: "12px",
          overflow: "hidden",
        }}
      >
        {error ? (
          <div style={{ padding: "28px", textAlign: "center", color: "#b91c1c" }}>
            <AlertCircle size={22} style={{ marginBottom: "6px" }} />
            <p style={{ margin: 0, fontSize: "13.5px" }}>{error}</p>
          </div>
        ) : loading ? (
          <div style={{ padding: "36px", textAlign: "center", color: "#6b7280", fontSize: "13.5px" }}>
            Loading reviews…
          </div>
        ) : reviews.length === 0 ? (
          <div style={{ padding: "40px 20px", textAlign: "center", color: "#6b7280" }}>
            <MessageSquare size={26} style={{ opacity: 0.45, marginBottom: "8px" }} />
            <p style={{ margin: 0, fontSize: "14px", fontWeight: 600, color: "#374151" }}>
              No reviews match your filters
            </p>
            <p style={{ margin: "4px 0 0", fontSize: "12.5px" }}>
              Customer ratings submitted on product pages will appear here for moderation.
            </p>
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", minWidth: "780px" }}>
              <thead>
                <tr style={{ background: "#f9fafb", borderBottom: "1px solid #e5e7eb", textAlign: "left" }}>
                  <th style={{ padding: "12px 16px", fontSize: "12px", fontWeight: 700, color: "#4b5563" }}>Product</th>
                  <th style={{ padding: "12px 16px", fontSize: "12px", fontWeight: 700, color: "#4b5563" }}>Customer</th>
                  <th style={{ padding: "12px 16px", fontSize: "12px", fontWeight: 700, color: "#4b5563" }}>Rating</th>
                  <th style={{ padding: "12px 16px", fontSize: "12px", fontWeight: 700, color: "#4b5563" }}>Review</th>
                  <th style={{ padding: "12px 16px", fontSize: "12px", fontWeight: 700, color: "#4b5563" }}>Status</th>
                  <th style={{ padding: "12px 16px", fontSize: "12px", fontWeight: 700, color: "#4b5563" }}>Date</th>
                  <th style={{ padding: "12px 16px", fontSize: "12px", fontWeight: 700, color: "#4b5563", textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {reviews.map((rev) => {
                  const busy = mutatingId === rev.id;
                  return (
                    <tr key={rev.id} style={{ borderBottom: "1px solid #f3f4f6" }}>
                      <td style={{ padding: "13px 16px", fontSize: "13.5px", fontWeight: 600, color: "#111827" }}>
                        {rev.product_name || "—"}
                      </td>
                      <td style={{ padding: "13px 16px", fontSize: "13px" }}>
                        <div style={{ fontWeight: 600, color: "#1f2937" }}>
                          {rev.display_name || "Customer"}
                        </div>
                        <div style={{ fontSize: "12px", color: "#6b7280" }}>
                          {rev.user_email || "—"}
                        </div>
                      </td>
                      <td style={{ padding: "13px 16px", whiteSpace: "nowrap" }}>
                        <StarRow rating={rev.rating} />
                        <span style={{ marginLeft: "6px", fontSize: "12px", fontWeight: 700, color: "#374151" }}>
                          {rev.rating}.0
                        </span>
                      </td>
                      <td style={{ padding: "13px 16px", fontSize: "13px", color: "#374151", maxWidth: "280px" }}>
                        {rev.review_text ? (
                          <span style={{ lineHeight: 1.45 }}>{rev.review_text}</span>
                        ) : (
                          <span style={{ color: "#9ca3af", fontStyle: "italic" }}>Rating only</span>
                        )}
                      </td>
                      <td style={{ padding: "13px 16px" }}>
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "5px",
                            padding: "3px 10px",
                            borderRadius: "999px",
                            fontSize: "11.5px",
                            fontWeight: 700,
                            background: rev.is_approved ? "#dcfce7" : "#fef9c3",
                            color: rev.is_approved ? "#166534" : "#854d0e",
                          }}
                        >
                          {rev.is_approved ? "Approved" : "Pending"}
                        </span>
                      </td>
                      <td style={{ padding: "13px 16px", fontSize: "12.5px", color: "#6b7280", whiteSpace: "nowrap" }}>
                        {formatDate(rev.created_at)}
                      </td>
                      <td style={{ padding: "13px 16px", textAlign: "right", whiteSpace: "nowrap" }}>
                        <div style={{ display: "inline-flex", gap: "6px" }}>
                          {!rev.is_approved ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleToggleApprove(rev, true)}
                              style={{
                                height: "30px",
                                padding: "0 10px",
                                borderRadius: "6px",
                                border: "1px solid #86efac",
                                background: "#f0fdf4",
                                color: "#15803d",
                                fontSize: "12px",
                                fontWeight: 700,
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                cursor: busy ? "not-allowed" : "pointer",
                              }}
                              title="Approve and show on storefront"
                            >
                              <CheckCircle2 size={13} />
                              Approve
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleToggleApprove(rev, false)}
                              style={{
                                height: "30px",
                                padding: "0 10px",
                                borderRadius: "6px",
                                border: "1px solid #fde047",
                                background: "#fefce8",
                                color: "#854d0e",
                                fontSize: "12px",
                                fontWeight: 700,
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "4px",
                                cursor: busy ? "not-allowed" : "pointer",
                              }}
                              title="Hide from storefront"
                            >
                              <XCircle size={13} />
                              Hide
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => setDeleteTarget(rev)}
                            style={{
                              height: "30px",
                              width: "30px",
                              borderRadius: "6px",
                              border: "1px solid #fecaca",
                              background: "#fef2f2",
                              color: "#b91c1c",
                              display: "inline-grid",
                              placeItems: "center",
                              cursor: busy ? "not-allowed" : "pointer",
                            }}
                            title="Delete review permanently"
                            aria-label="Delete review"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {!loading && !error && totalCount > 0 && (
          <div
            style={{
              padding: "12px 16px",
              borderTop: "1px solid #e5e7eb",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              fontSize: "13px",
              color: "#6b7280",
            }}
          >
            <span>
              Page <strong>{page}</strong> · {totalCount} total {totalCount === 1 ? "review" : "reviews"}
            </span>
            <div style={{ display: "inline-flex", gap: "8px" }}>
              <button
                type="button"
                disabled={!hasPrev}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                style={{
                  height: "32px",
                  padding: "0 10px",
                  borderRadius: "6px",
                  border: "1px solid #d1d5db",
                  background: "#fff",
                  color: hasPrev ? "#111827" : "#9ca3af",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  cursor: hasPrev ? "pointer" : "not-allowed",
                }}
              >
                <ChevronLeft size={14} /> Prev
              </button>
              <button
                type="button"
                disabled={!hasNext}
                onClick={() => setPage((p) => p + 1)}
                style={{
                  height: "32px",
                  padding: "0 10px",
                  borderRadius: "6px",
                  border: "1px solid #d1d5db",
                  background: "#fff",
                  color: hasNext ? "#111827" : "#9ca3af",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  cursor: hasNext ? "pointer" : "not-allowed",
                }}
              >
                Next <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setDeleteTarget(null);
          }}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.45)",
            display: "grid",
            placeItems: "center",
            zIndex: 1000,
            padding: "16px",
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            style={{
              background: "#fff",
              borderRadius: "12px",
              width: "100%",
              maxWidth: "420px",
              padding: "22px",
              boxShadow: "0 20px 45px rgba(0,0,0,0.2)",
            }}
          >
            <h3 style={{ margin: "0 0 8px", fontSize: "17px", color: "#111827" }}>
              Delete Review?
            </h3>
            <p style={{ margin: "0 0 18px", fontSize: "13.5px", color: "#4b5563", lineHeight: 1.5 }}>
              Permanently delete this {deleteTarget.rating}-star review by{" "}
              <strong>{deleteTarget.display_name || deleteTarget.user_email}</strong> for{" "}
              <strong>{deleteTarget.product_name}</strong>? This cannot be undone.
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px" }}>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                style={{
                  height: "36px",
                  padding: "0 14px",
                  borderRadius: "8px",
                  border: "1px solid #d1d5db",
                  background: "#fff",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={mutatingId === deleteTarget.id}
                onClick={handleConfirmDelete}
                style={{
                  height: "36px",
                  padding: "0 14px",
                  borderRadius: "8px",
                  border: "none",
                  background: "#dc2626",
                  color: "#fff",
                  fontSize: "13px",
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                {mutatingId === deleteTarget.id ? "Deleting…" : "Delete Review"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
