import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Star,
  Edit3,
  Trash2,
  RefreshCw,
  Loader2,
  Check,
  X,
  AlertCircle,
  MessageSquare,
} from "lucide-react";
import Button from "../../components/common/Button";
import {
  getMyReviews,
  updateMyReview,
  deleteMyReview,
} from "../../services/productService";

function formatReviewDate(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

export default function MyReviewsTab() {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState({ type: "", message: "" });
  const [editingId, setEditingId] = useState(null);
  const [editRating, setEditRating] = useState(5);
  const [editText, setEditText] = useState("");
  const [busyId, setBusyId] = useState(null);

  const loadReviews = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getMyReviews(1);
      setReviews(Array.isArray(data) ? data : data?.results || []);
    } catch (err) {
      setError(
        err?.response?.data?.detail || "Could not load your reviews. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const showNotice = (type, message) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback({ type: "", message: "" }), 3500);
  };

  const startEdit = (rev) => {
    setEditingId(rev.id);
    setEditRating(rev.rating);
    setEditText(rev.review_text || "");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditRating(5);
    setEditText("");
  };

  const handleSaveEdit = async (reviewId) => {
    setBusyId(reviewId);
    try {
      const updated = await updateMyReview(reviewId, {
        rating: editRating,
        review_text: editText.trim(),
      });
      setReviews((prev) =>
        prev.map((r) => (r.id === reviewId ? { ...r, ...updated } : r))
      );
      setEditingId(null);
      showNotice(
        "success",
        "Review updated! It has been sent back for admin approval."
      );
    } catch (err) {
      showNotice(
        "error",
        err?.response?.data?.detail || "Could not update your review."
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (reviewId) => {
    if (!window.confirm("Delete this review permanently?")) return;
    setBusyId(reviewId);
    try {
      await deleteMyReview(reviewId);
      setReviews((prev) => prev.filter((r) => r.id !== reviewId));
      showNotice("success", "Review deleted.");
    } catch (err) {
      showNotice(
        "error",
        err?.response?.data?.detail || "Could not delete your review."
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <article className="gv-dashboard-card gv-content-card">
      <header className="gv-card-header">
        <div>
          <h2 className="gv-card-title">My Reviews &amp; Ratings</h2>
          <p className="gv-card-subtitle">
            View, edit, or delete the ratings you&apos;ve shared on Green Village products.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={loadReviews}
          disabled={loading}
          icon={<RefreshCw size={14} className={loading ? "gv-spin" : ""} />}
        >
          Refresh
        </Button>
      </header>

      {feedback.message && (
        <div
          className={`gv-alert ${
            feedback.type === "error" ? "gv-alert--error" : "gv-alert--success"
          }`}
          role="status"
          style={{ marginBottom: "1rem" }}
        >
          <span>{feedback.message}</span>
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: "center", padding: "3rem 1rem" }}>
          <Loader2
            size={32}
            className="gv-spin"
            style={{ color: "#08712f", margin: "0 auto 0.75rem" }}
          />
          <p style={{ color: "#6b7280", fontSize: "0.9rem" }}>
            Loading your reviews...
          </p>
        </div>
      ) : error ? (
        <div style={{ textAlign: "center", padding: "2rem 1rem", color: "#b91c1c" }}>
          <AlertCircle size={24} style={{ marginBottom: "0.5rem" }} />
          <p style={{ margin: 0, fontSize: "0.9rem" }}>{error}</p>
        </div>
      ) : reviews.length === 0 ? (
        <div style={{ textAlign: "center", padding: "2.5rem 1rem", color: "#6b7280" }}>
          <MessageSquare size={32} style={{ opacity: 0.4, marginBottom: "0.6rem" }} />
          <p style={{ margin: "0 0 0.75rem", fontSize: "0.95rem", fontWeight: 600, color: "#374151" }}>
            You haven&apos;t submitted any reviews yet.
          </p>
          <Link to="/products" className="gv-text-link">
            Browse Products to Rate
          </Link>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: "0.85rem" }}>
          {reviews.map((rev) => {
            const isEditing = editingId === rev.id;
            const busy = busyId === rev.id;
            return (
              <div
                key={rev.id}
                style={{
                  padding: "1rem 1.15rem",
                  borderRadius: "10px",
                  border: "1px solid #e5e7eb",
                  background: "#fbfdf9",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.6rem",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "0.5rem",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", flexWrap: "wrap" }}>
                    <Link
                      to={`/products/${rev.product}`}
                      style={{
                        fontWeight: 700,
                        fontSize: "0.95rem",
                        color: "#111c14",
                        textDecoration: "none",
                      }}
                    >
                      {rev.product_name || "Product"}
                    </Link>
                    <span
                      style={{
                        fontSize: "0.72rem",
                        fontWeight: 700,
                        padding: "2px 8px",
                        borderRadius: "999px",
                        background: rev.is_approved ? "#dcfce7" : "#fef9c3",
                        color: rev.is_approved ? "#166534" : "#854d0e",
                      }}
                    >
                      {rev.is_approved ? "Published" : "Pending Approval"}
                    </span>
                  </div>

                  <span style={{ fontSize: "0.78rem", color: "#6b7280" }}>
                    {formatReviewDate(rev.created_at)}
                  </span>
                </div>

                {isEditing ? (
                  <div style={{ display: "flex", flexDirection: "column", gap: "0.6rem" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "4px" }}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setEditRating(n)}
                          style={{
                            background: "none",
                            border: "none",
                            cursor: "pointer",
                            padding: "2px",
                          }}
                          aria-label={`Rate ${n} stars`}
                        >
                          <Star
                            size={19}
                            fill={n <= editRating ? "#eab308" : "none"}
                            stroke={n <= editRating ? "#eab308" : "#94a3b8"}
                          />
                        </button>
                      ))}
                      <span style={{ fontSize: "0.8rem", color: "#4b5563", marginLeft: "6px" }}>
                        {editRating} / 5
                      </span>
                    </div>
                    <textarea
                      rows={2}
                      value={editText}
                      onChange={(e) => setEditText(e.target.value)}
                      placeholder="Update your review text (optional)..."
                      style={{
                        width: "100%",
                        padding: "8px 10px",
                        borderRadius: "8px",
                        border: "1px solid #cbd5e1",
                        fontSize: "0.88rem",
                      }}
                    />
                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleSaveEdit(rev.id)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          padding: "6px 12px",
                          borderRadius: "6px",
                          border: "none",
                          background: "#156930",
                          color: "#fff",
                          fontSize: "0.8rem",
                          fontWeight: 700,
                          cursor: busy ? "not-allowed" : "pointer",
                        }}
                      >
                        <Check size={14} />
                        {busy ? "Saving..." : "Save Changes"}
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={cancelEdit}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          padding: "6px 12px",
                          borderRadius: "6px",
                          border: "1px solid #d1d5db",
                          background: "#fff",
                          color: "#374151",
                          fontSize: "0.8rem",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        <X size={14} />
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div style={{ display: "flex", alignItems: "center", gap: "3px" }}>
                      {[1, 2, 3, 4, 5].map((n) => (
                        <Star
                          key={n}
                          size={14}
                          fill={n <= rev.rating ? "#eab308" : "none"}
                          stroke={n <= rev.rating ? "#eab308" : "#cbd5e1"}
                        />
                      ))}
                      <span style={{ fontSize: "0.8rem", fontWeight: 700, marginLeft: "4px", color: "#374151" }}>
                        {rev.rating}.0
                      </span>
                    </div>

                    <p
                      style={{
                        margin: 0,
                        fontSize: "0.88rem",
                        color: rev.review_text ? "#374151" : "#9ca3af",
                        fontStyle: rev.review_text ? "normal" : "italic",
                        lineHeight: 1.5,
                      }}
                    >
                      {rev.review_text || "Rating only — no written comment."}
                    </p>

                    <div style={{ display: "flex", gap: "0.5rem", marginTop: "0.2rem" }}>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => startEdit(rev)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          padding: "5px 10px",
                          borderRadius: "6px",
                          border: "1px solid #d1d5db",
                          background: "#fff",
                          color: "#374151",
                          fontSize: "0.78rem",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        <Edit3 size={13} />
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDelete(rev.id)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "4px",
                          padding: "5px 10px",
                          borderRadius: "6px",
                          border: "1px solid #fecaca",
                          background: "#fef2f2",
                          color: "#b91c1c",
                          fontSize: "0.78rem",
                          fontWeight: 600,
                          cursor: "pointer",
                        }}
                      >
                        <Trash2 size={13} />
                        Delete
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      )}
    </article>
  );
}
