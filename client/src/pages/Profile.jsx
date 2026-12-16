import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { Download, Heart, X } from "lucide-react";
import Navbar from "../ui/Navbar";
import { auth } from "../firebase";
import { downloadCombinedBeforeAfter } from "../lib/combineBeforeAfter";
import {
  removeWishlistItemById,
  subscribeCreations,
  subscribeWishlist,
} from "../lib/userFirestore";
import "./Profile.css";

function formatDate(ts) {
  if (!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

async function downloadUrl(url, filename) {
  const res = await fetch(url);
  const blob = await res.blob();
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

async function downloadCreationImage(beforeUrl, afterUrl, id) {
  if (beforeUrl && afterUrl) {
    try {
      await downloadCombinedBeforeAfter(
        beforeUrl,
        afterUrl,
        `decormate-before-after-${id}.jpg`,
      );
      return;
    } catch (e) {
      console.warn("Combined download failed, falling back to separate files:", e);
    }
  }
  if (beforeUrl) await downloadUrl(beforeUrl, `decormate-before-${id}.jpg`);
  if (afterUrl) await downloadUrl(afterUrl, `decormate-after-${id}.jpg`);
}

export default function Profile() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [authReady, setAuthReady] = useState(false);
  const [tab, setTab] = useState("creations");
  const [wishlist, setWishlist] = useState([]);
  const [creations, setCreations] = useState([]);
  const [listenerError, setListenerError] = useState(null);
  const [lightbox, setLightbox] = useState(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!user) return undefined;
    setListenerError(null);
    const unsubW = subscribeWishlist(
      user.uid,
      setWishlist,
      (e) => setListenerError(e.message),
    );
    const unsubC = subscribeCreations(
      user.uid,
      setCreations,
      (e) => setListenerError(e.message),
    );
    return () => {
      unsubW();
      unsubC();
    };
  }, [user]);

  useEffect(() => {
    if (authReady && !user) navigate("/login", { state: { from: "/profile" } });
  }, [authReady, user, navigate]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") setLightbox(null);
    };
    if (lightbox) {
      document.addEventListener("keydown", onKey);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [lightbox]);

  const handleRemoveWish = async (id) => {
    if (!user) return;
    try {
      await removeWishlistItemById(user.uid, id);
    } catch (e) {
      alert(e.message || "Could not remove item.");
    }
  };

  if (!authReady || !user) {
    return (
      <div className="profile-page">
        <Navbar />
        <main className="profile-main">
          <p className="profile-empty">Checking your session…</p>
        </main>
      </div>
    );
  }

  return (
    <div className="profile-page">
      <Navbar />

      <main className="profile-main">
        <motion.section
          className="profile-hero"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1 className="profile-title">Your profile</h1>
          <p className="profile-sub">
            Saved redesigns and products you love, synced to your account.
          </p>
        </motion.section>

        {listenerError && (
          <div className="profile-error">
            {listenerError} — check Firestore rules and that{" "}
            <code>addedAt</code> / <code>createdAt</code> exist on new writes.
          </div>
        )}

        <div className="profile-tabs">
          <button
            type="button"
            className={`profile-tab ${tab === "creations" ? "active" : ""}`}
            onClick={() => setTab("creations")}
          >
            My Creations
          </button>
          <button
            type="button"
            className={`profile-tab ${tab === "wishlist" ? "active" : ""}`}
            onClick={() => setTab("wishlist")}
          >
            Wishlist ({wishlist.length})
          </button>
        </div>

        {tab === "creations" && (
          <section>
            <h2 className="profile-section-title">My Creations</h2>
            {creations.length === 0 ? (
              <p className="profile-empty">
                No saved creations yet. Open a result and use &quot;Save your
                creation&quot; to store your before &amp; after here.
              </p>
            ) : (
              <div className="profile-creations-grid">
                {creations.map((c) => (
                  <motion.article
                    key={c.id}
                    className="creation-card"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <div className="creation-pair">
                      <img src={c.beforeUrl} alt="Before" loading="lazy" />
                      <img src={c.afterUrl} alt="After" loading="lazy" />
                    </div>
                    <div className="creation-meta">
                      <div>
                        <strong>Saved:</strong> {formatDate(c.createdAt)}
                      </div>
                      {(c.roomType || c.selectedStyle) && (
                        <div>
                          {c.roomType && (
                            <>
                              <strong>Room:</strong> {c.roomType}{" "}
                            </>
                          )}
                          {c.selectedStyle && (
                            <>
                              · <strong>Style:</strong> {c.selectedStyle}
                            </>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="creation-actions">
                      <button
                        type="button"
                        className="creation-btn-view"
                        onClick={() =>
                          setLightbox({
                            id: c.id,
                            beforeUrl: c.beforeUrl,
                            afterUrl: c.afterUrl,
                          })
                        }
                      >
                        View Before &amp; After
                      </button>
                    </div>
                  </motion.article>
                ))}
              </div>
            )}
          </section>
        )}

        {tab === "wishlist" && (
          <section>
            <h2 className="profile-section-title">Wishlist</h2>
            {wishlist.length === 0 ? (
              <p className="profile-empty">
                Tap the heart on a recommended product to add it here.
              </p>
            ) : (
              <div className="profile-wishlist-grid">
                {wishlist.map((w) => (
                  <motion.article
                    key={w.id}
                    className="wish-card"
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                  >
                    <button
                      type="button"
                      className="wish-remove"
                      title="Remove from wishlist"
                      onClick={() => handleRemoveWish(w.id)}
                    >
                      <Heart
                        size={20}
                        fill="currentColor"
                        strokeWidth={1.5}
                      />
                    </button>
                    <div className="wish-img-wrap">
                      {w.thumbnail ? (
                        <img src={w.thumbnail} alt="" loading="lazy" />
                      ) : (
                        <span>🛋️</span>
                      )}
                    </div>
                    <div className="wish-body">
                      {w.category && (
                        <span className="wish-category">{w.category}</span>
                      )}
                      <h3 className="wish-title">{w.title || "Product"}</h3>
                      <div className="wish-footer">
                        <span className="wish-price">{w.price || "—"}</span>
                        <a
                          href={w.link || "#"}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="wish-link"
                        >
                          View ↗
                        </a>
                      </div>
                    </div>
                  </motion.article>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      <AnimatePresence>
        {lightbox && (
          <motion.div
            className="creation-lightbox"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
          >
            <button
              type="button"
              className="creation-lightbox-backdrop"
              aria-label="Close"
              onClick={() => setLightbox(null)}
            />
            <motion.div
              className="creation-lightbox-panel"
              role="dialog"
              aria-modal="true"
              aria-labelledby="creation-lightbox-title"
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 12 }}
              transition={{ duration: 0.25 }}
            >
              <div className="creation-lightbox-toolbar">
                <h2 id="creation-lightbox-title" className="creation-lightbox-title">
                  Before &amp; After
                </h2>
                <div className="creation-lightbox-toolbar-actions">
                  <button
                    type="button"
                    className="creation-lightbox-icon-btn"
                    title="Close"
                    onClick={() => setLightbox(null)}
                  >
                    <X size={24} strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    className="creation-lightbox-icon-btn creation-lightbox-download"
                    title="Download as one side-by-side image"
                    onClick={() =>
                      downloadCreationImage(
                        lightbox.beforeUrl,
                        lightbox.afterUrl,
                        lightbox.id,
                      )
                    }
                  >
                    <Download size={22} strokeWidth={2} />
                  </button>
                </div>
              </div>
              <div className="creation-lightbox-pair">
                <figure className="creation-lightbox-fig">
                  <img src={lightbox.beforeUrl} alt="Before" />
                  <figcaption>Before</figcaption>
                </figure>
                <figure className="creation-lightbox-fig">
                  <img src={lightbox.afterUrl} alt="After" />
                  <figcaption>After</figcaption>
                </figure>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
