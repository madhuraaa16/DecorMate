import { motion, AnimatePresence } from "framer-motion";
import { Compare } from "../components/ui/compare";
import { useLocation, useNavigate } from "react-router-dom";
import { useState, useEffect } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { Heart } from "lucide-react";
import Navbar from "../ui/Navbar";
import { auth } from "../firebase";
import {
  addWishlistItem,
  removeWishlistItemById,
  saveUserCreation,
  subscribeWishlist,
  wishlistItemId,
} from "../lib/userFirestore";
import { LocationInput } from "../ui/LocationInput";
import "./Result.css";

// ── Rating stars helper ───────────────────────────────────────────────────────
const Stars = ({ rating }) => {
  const full = Math.round(Number(rating) || 0);
  const empty = 5 - full;
  return (
    <span>
      {"★".repeat(Math.max(0, full))}
      {"☆".repeat(Math.max(0, empty))}
    </span>
  );
};

// ── Style metadata ────────────────────────────────────────────────────────────
const STYLE_META = {
  modern:        { emoji: "🏙️", label: "Modern" },
  scandinavian:  { emoji: "🌿", label: "Scandinavian" },
  minimalist:    { emoji: "⬜", label: "Minimalist" },
  bohemian:      { emoji: "🪬", label: "Bohemian" },
  industrial:    { emoji: "⚙️", label: "Industrial" },
  "mid-century": { emoji: "🛋️", label: "Mid-Century" },
  rustic:        { emoji: "🪵", label: "Rustic" },
  contemporary:  { emoji: "✨", label: "Contemporary" },
  classic:       { emoji: "🏛️", label: "Classic" },
  luxury:        { emoji: "💎", label: "Luxury" },
};

const ROOM_META = {
  "Living room": "🛋️",
  "Bedroom":     "🛏️",
  "Study room":  "📚",
  "Kitchen":     "🍳",
  "Dining room": "🍽️",
  "Balcony":     "🌅",
};

function formatBudget(budget) {
  if (!budget) return null;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(budget);
}

function Result() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    originalImage,
    aiImage,
    locationCoords,
    locationDisplay,
    selectedStyle,
    roomType,
    budget,
  } = location.state || {};

  // ── Unified location state ────────────────────────────────────────────────
  const [locationText, setLocationText] = useState(locationDisplay || "");
  const [activeCoords, setActiveCoords] = useState(locationCoords || null);

  const handleLocationChange = (text, newCoords) => {
    setLocationText(text);
    if (newCoords) setActiveCoords(newCoords);
  };

  // ── Product recommendations state ─────────────────────────────────────────
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [fetched, setFetched] = useState(false);

  // ── Vendors state ──────────────────────────────────────────────────────────
  const [vendors, setVendors] = useState([]);
  const [vendorLoading, setVendorLoading] = useState(false);
  const [vendorError, setVendorError] = useState(null);
  const [vendorsFetched, setVendorsFetched] = useState(false);

  const [user, setUser] = useState(null);
  const [savedWishIds, setSavedWishIds] = useState(() => new Set());
  const [wishToggleBusy, setWishToggleBusy] = useState(null);
  const [saveCreationBusy, setSaveCreationBusy] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, setUser);
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user?.uid || !fetched) return undefined;
    const unsub = subscribeWishlist(
      user.uid,
      (rows) => setSavedWishIds(new Set(rows.map((r) => r.id))),
      () => {},
    );
    return () => unsub();
  }, [user?.uid, fetched]);

  const downloadImageFile = async (src, filename) => {
    if (!src) {
      alert("Image not available.");
      return;
    }
    try {
      const blob = await fetch(src).then((r) => r.blob());
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = filename;
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      alert(e.message || "Download failed.");
    }
  };

  const handleToggleWishlist = async (item) => {
    if (!user) {
      navigate("/login", { state: { from: "/results" } });
      return;
    }
    const id = wishlistItemId(item);
    if (wishToggleBusy === id) return;
    setWishToggleBusy(id);
    try {
      if (savedWishIds.has(id)) await removeWishlistItemById(user.uid, id);
      else await addWishlistItem(user.uid, item);
    } catch (e) {
      alert(e.message || "Could not update wishlist.");
    } finally {
      setWishToggleBusy(null);
    }
  };

  const handleSaveCreation = async () => {
    if (!user) {
      navigate("/login", { state: { from: "/results" } });
      return;
    }
    if (!originalImage || !aiImage) {
      alert("Missing before or after image.");
      return;
    }
    setSaveCreationBusy(true);
    try {
      await saveUserCreation(user.uid, {
        beforeSrc: originalImage,
        afterSrc: aiImage,
        selectedStyle,
        roomType,
        budget,
      });
      alert("Saved to Profile → My Creations.");
    } catch (e) {
      alert(e.message || "Could not save. Check Firestore rules and image size.");
    } finally {
      setSaveCreationBusy(false);
    }
  };

  // ── Helpers ────────────────────────────────────────────────────────────────
  const toBase64 = async (src) => {
    if (src.startsWith("data:image")) return src;
    const res = await fetch(src);
    const blob = await res.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  // ── Fetch product recommendations ─────────────────────────────────────────
  const handleGetRecommendations = async () => {
    if (!aiImage) {
      setError("No redesigned image found. Please try again.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const base64Image = await toBase64(aiImage);
      const response = await fetch("http://localhost:5000/api/recommend", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageUrl: base64Image,
          country: "in",
          style: selectedStyle || null,
          roomType: roomType || null,
          budget: typeof budget === "number" && budget > 0 ? budget : null,
        }),
      });
      const data = await response.json();
      if (!response.ok || !data.success)
        throw new Error(data.error || "Failed to fetch recommendations.");
      setRecommendations(data.recommendations || []);
      setFetched(true);
    } catch (err) {
      setError(err.message || "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // ── Fetch nearby vendors ───────────────────────────────────────────────────
  const handleGetVendors = async () => {
    if (!activeCoords) {
      setVendorError("Please select a location first.");
      return;
    }
    setVendorLoading(true);
    setVendorError(null);
    setVendorsFetched(false);
    try {
      const response = await fetch("http://localhost:5000/api/vendors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          location: `${activeCoords.lat},${activeCoords.lng}`,
        }),
      });
      const data = await response.json();
      if (!response.ok)
        throw new Error(data.error || "Failed to fetch vendors.");
      setVendors(data.vendors || []);
      setVendorsFetched(true);
    } catch (err) {
      setVendorError(err.message || "Could not load nearby vendors.");
    } finally {
      setVendorLoading(false);
    }
  };

  const allProducts = recommendations.flatMap((rec) =>
    (rec.products || []).map((p) => ({ ...p, category: rec.detectedItem }))
  );

  const mapsUrl = (vendor) =>
    `https://www.google.com/maps/dir/?api=1&destination=${vendor.lat},${vendor.lng}`;

  // ── Derived display values ────────────────────────────────────────────────
  const styleMeta = STYLE_META[selectedStyle?.toLowerCase()] || {
    emoji: "🎨",
    label: selectedStyle || "Custom",
  };
  const roomEmoji = ROOM_META[roomType] || "🏠";
  const formattedBudget = formatBudget(budget);
  const hasSummary = selectedStyle || roomType || budget;

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="results-container">
      <Navbar />

      <main className="results-main">
        {/* ── Header ── */}
        <motion.section
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="results-header"
        >
          <h1 className="results-title">
            Before &amp; After:{" "}
            <span className="text-accent">Your Dream Space</span>
          </h1>
          <p className="results-subtitle">
            Drag the slider to explore before and after views of your room.
          </p>
        </motion.section>

        {/* ── Design Summary Card ── */}
        {hasSummary && (
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.15 }}
            className="design-summary"
          >
            <p className="design-summary-label">✦ Your Design Brief</p>
            <div className="design-summary-chips">
              {selectedStyle && (
                <div className="summary-chip">
                  <span className="summary-chip-emoji">{styleMeta.emoji}</span>
                  <div className="summary-chip-text">
                    <span className="summary-chip-key">Style</span>
                    <span className="summary-chip-value">{styleMeta.label}</span>
                  </div>
                </div>
              )}
              {roomType && (
                <div className="summary-chip">
                  <span className="summary-chip-emoji">{roomEmoji}</span>
                  <div className="summary-chip-text">
                    <span className="summary-chip-key">Room</span>
                    <span className="summary-chip-value">{roomType}</span>
                  </div>
                </div>
              )}
              {formattedBudget && (
                <div className="summary-chip">
                  <span className="summary-chip-emoji">💰</span>
                  <div className="summary-chip-text">
                    <span className="summary-chip-key">Budget</span>
                    <span className="summary-chip-value">{formattedBudget}</span>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}

        <div className="divider" />

        {/* ── Before / After Slider ── */}
        <motion.section
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.2 }}
          className="slider-section"
        >
          <div className="slider-container">
            <div className="compare-wrapper">
              <Compare
                firstImage={originalImage}
                secondImage={aiImage}
                firstImageClassName="object-cover"
                secondImageClassName="object-cover"
                className="results-compare"
                slideMode="drag"
              />
            </div>
          </div>
        </motion.section>

        {/* ── Action Buttons ── */}
        <motion.section
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.4 }}
          className="downloads-section"
        >
          <div className="download-buttons">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              type="button"
              className="btn-primary"
              onClick={() =>
                downloadImageFile(aiImage, "decormate-redesign.jpg")
              }
            >
              Download redesign
            </motion.button>

            <motion.button
              whileHover={{ scale: saveCreationBusy ? 1 : 1.05 }}
              whileTap={{ scale: saveCreationBusy ? 1 : 0.95 }}
              type="button"
              className="btn-save-creation"
              onClick={handleSaveCreation}
              disabled={saveCreationBusy}
            >
              {saveCreationBusy ? "Saving…" : "💾 Save your creation"}
            </motion.button>

            <motion.button
              whileHover={{ scale: loading ? 1 : 1.05 }}
              whileTap={{ scale: loading ? 1 : 0.95 }}
              onClick={handleGetRecommendations}
              disabled={loading}
              className="btn-recommend"
            >
              {loading ? (
                <span className="btn-loading">
                  <span className="spinner" />
                  Scanning your design…
                </span>
              ) : (
                <>🛍️ Get Product Recommendations</>
              )}
            </motion.button>
          </div>

          {error && (
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="error-msg"
            >
              ⚠️ {error}
            </motion.p>
          )}
        </motion.section>

        <div className="divider" />

        {/* ── Product Grid ── */}
        <AnimatePresence>
          {fetched && (
            <motion.section
              key="recommendations"
              initial={{ opacity: 0, y: 50 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6 }}
              className="furniture-section"
            >
              <h2 className="section-title">
                🎯 Products Detected in Your Design
              </h2>

              {/* Context line under the title */}
              {(selectedStyle || roomType || formattedBudget) && (
                <p className="reco-style-context">
                  Showing{" "}
                  {selectedStyle && <strong>{styleMeta.label} </strong>}
                  products
                  {roomType && ` for your ${roomType.toLowerCase()}`}
                  {formattedBudget && ` · budget up to ${formattedBudget}`}
                </p>
              )}

              <div className="category-pills">
                {recommendations.map((rec, i) => (
                  <span key={i} className="category-pill">
                    {rec.detectedItem}
                  </span>
                ))}
              </div>

              {allProducts.length === 0 ? (
                <p className="no-products">
                  No products found for this design. Try a different image.
                </p>
              ) : (
                <div className="furniture-grid">
                  {allProducts.map((item, index) => {
                    const wid = wishlistItemId(item);
                    const inWish = savedWishIds.has(wid);
                    return (
                    <motion.div
                      key={wid}
                      initial={{ opacity: 0, y: 30 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: index * 0.07 }}
                      whileHover={{ scale: 1.03, y: -4 }}
                      className="furniture-item"
                    >
                      <div
                        className="store-badge"
                        style={{ background: item.storeColor || "#F3A49C" }}
                      >
                        {item.storeLogo || "🏪"} {item.source || "Store"}
                      </div>

                      <div className="item-image">
                        <button
                          type="button"
                          className={`wishlist-heart-btn${inWish ? " wishlist-heart-btn--active" : ""}`}
                          title={
                            inWish
                              ? "Remove from wishlist"
                              : "Add to wishlist"
                          }
                          disabled={wishToggleBusy === wid}
                          onClick={() => handleToggleWishlist(item)}
                        >
                          <Heart
                            size={22}
                            strokeWidth={1.75}
                            fill={inWish ? "currentColor" : "none"}
                          />
                        </button>
                        {item.thumbnail ? (
                          <img
                            src={item.thumbnail}
                            alt={item.title}
                            className="item-img"
                            onError={(e) => {
                              e.target.style.display = "none";
                              e.target.nextSibling.style.display = "flex";
                            }}
                          />
                        ) : null}
                        <div
                          className="item-img-fallback"
                          style={{ display: item.thumbnail ? "none" : "flex" }}
                        >
                          🛋️
                        </div>
                      </div>

                      <div className="item-content">
                        <span className="item-category-tag">
                          {item.category}
                        </span>
                        <h3 className="item-name" title={item.title}>
                          {item.title?.length > 60
                            ? item.title.slice(0, 57) + "…"
                            : item.title || "Product"}
                        </h3>

                        {item.rating && (
                          <p className="item-rating">
                            <Stars rating={item.rating} />
                            {item.reviews && (
                              <span className="item-reviews">
                                ({item.reviews.toLocaleString()})
                              </span>
                            )}
                          </p>
                        )}

                        <div className="item-footer">
                          <span className="item-price">
                            {item.price || "N/A"}
                          </span>
                          <motion.a
                            href={item.link || "#"}
                            target="_blank"
                            rel="noopener noreferrer"
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            className="btn-cart"
                          >
                            Check Now ↗
                          </motion.a>
                        </div>
                      </div>
                    </motion.div>
                    );
                  })}
                </div>
              )}
            </motion.section>
          )}
        </AnimatePresence>

        {/* ── Pre-fetch nudge ── */}
        {!fetched && (
          <motion.section
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.6 }}
            className="furniture-section"
          >
            <h2 className="section-title">
              Want to shop this look? Click the button above to get AI-powered
              product recommendations from your redesigned room.
            </h2>
          </motion.section>
        )}

        <div className="divider" />

        {/* ── Nearby Vendors Section ── */}
        <motion.section
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.7 }}
          className="furniture-section"
        >
          <h2 className="section-title">Discover Nearby Vendors</h2>

          <div className="vendors-header">
            <LocationInput
              location={locationText}
              onLocationChange={handleLocationChange}
            />

            <motion.button
              whileHover={{ scale: vendorLoading || !activeCoords ? 1 : 1.05 }}
              whileTap={{ scale: vendorLoading || !activeCoords ? 1 : 0.95 }}
              onClick={handleGetVendors}
              disabled={vendorLoading || !activeCoords}
              className="btn-recommend"
            >
              {vendorLoading ? (
                <span className="btn-loading">
                  <span className="spinner" />
                  Finding vendors…
                </span>
              ) : (
                <>📍 Find Nearby Vendors</>
              )}
            </motion.button>
          </div>

          {!activeCoords && (
            <p className="vendors-no-location">
              ℹ️ No location set — enter one above or go back and pick a
              location to enable vendor search.
            </p>
          )}

          {activeCoords && locationText && (
            <p className="vendors-current-location">
              🗺️ Searching near: <strong>{locationText}</strong>
            </p>
          )}

          {vendorError && (
            <motion.div className="error-msg">
              ⚠️ {vendorError}
              <button onClick={handleGetVendors} className="retry-btn">
                Retry
              </button>
            </motion.div>
          )}

          <AnimatePresence>
            {vendorsFetched && (
              <motion.div
                key="vendors"
                initial={{ opacity: 0, y: 30 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5 }}
              >
                {vendors.length === 0 ? (
                  <p className="no-products">
                    No nearby vendors found. Try a different location.
                  </p>
                ) : (
                  <div className="vendors-grid">
                    {vendors.map((vendor, index) => (
                      <motion.div
                        key={vendor.placeId || index}
                        initial={{ opacity: 0, y: 24 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.35, delay: index * 0.06 }}
                        whileHover={{ scale: 1.02, y: -3 }}
                        className="vendor-card"
                      >
                        <div
                          className={`vendor-status-badge ${vendor.openNow ? "open" : "closed"}`}
                        >
                          {vendor.openNow ? "● Open now" : "● Closed"}
                        </div>

                        <div className="vendor-icon">🏪</div>

                        <div className="vendor-info">
                          <h3 className="vendor-name" title={vendor.name}>
                            {vendor.name}
                          </h3>
                          <p className="vendor-address">
                            <span className="vendor-address-icon">📍</span>
                            {vendor.address || "Address unavailable"}
                          </p>

                          {vendor.rating !== "N/A" && (
                            <p className="vendor-rating">
                              <Stars rating={vendor.rating} />
                              <span className="vendor-rating-value">
                                {vendor.rating}
                              </span>
                            </p>
                          )}
                        </div>

                        <motion.a
                          href={mapsUrl(vendor)}
                          target="_blank"
                          rel="noopener noreferrer"
                          whileHover={{ scale: 1.05 }}
                          whileTap={{ scale: 0.95 }}
                          className="btn-directions"
                        >
                          Get Directions ↗
                        </motion.a>
                      </motion.div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.section>
      </main>
    </div>
  );
}

export default Result;