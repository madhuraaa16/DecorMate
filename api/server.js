const express = require("express");
const cors = require("cors");
const https = require("https");
const http = require("http");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, ".env") });

const app = express();
const PORT = process.env.PORT || 5000;
const SERP_API_KEY = process.env.SERP_API_KEY;
const IMGBB_API_KEY = process.env.IMGBB_API_KEY;

console.log("✅ SERP KEY:", SERP_API_KEY ? SERP_API_KEY.slice(0, 6) + "..." : "MISSING ❌");
console.log("✅ IMGBB KEY:", IMGBB_API_KEY ? IMGBB_API_KEY.slice(0, 6) + "..." : "MISSING ❌");
console.log("✅ GOOGLE MAPS KEY:", process.env.GOOGLE_MAPS_BACKEND_API_KEY ? process.env.GOOGLE_MAPS_BACKEND_API_KEY.slice(0, 6) + "..." : "MISSING ❌");

app.use(cors());
app.use(express.json({ limit: "50mb" }));
app.use(express.urlencoded({ limit: "50mb", extended: true }));

// ── Mount vendor router ──────────────────────────────────────────────────────
const vendorsRouter = require("./vendor");
app.use("/api", vendorsRouter);

// ── Native GET helper ────────────────────────────────────────────────────────
function fetchJson(urlString) {
  return new Promise((resolve, reject) => {
    const parsedUrl = new URL(urlString);
    const lib = parsedUrl.protocol === "https:" ? https : http;
    lib.get(urlString, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { reject(new Error("Failed to parse JSON response")); }
      });
    }).on("error", (err) => reject(err));
  });
}

// ── POST helper for ImgBB ────────────────────────────────────────────────────
function postForm(urlString, body) {
  return new Promise((resolve, reject) => {
    const encodedBody = new URLSearchParams(body).toString();
    const parsedUrl = new URL(urlString);
    const options = {
      hostname: parsedUrl.hostname,
      path: parsedUrl.pathname + parsedUrl.search,
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        "Content-Length": Buffer.byteLength(encodedBody),
      },
    };
    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", (chunk) => (data += chunk));
      res.on("end", () => {
        try { resolve(JSON.parse(data)); }
        catch (e) { reject(new Error("Failed to parse JSON")); }
      });
    });
    req.on("error", reject);
    req.write(encodedBody);
    req.end();
  });
}

// ── Upload to ImgBB ──────────────────────────────────────────────────────────
async function uploadToImgBB(imageData) {
  if (!IMGBB_API_KEY) throw new Error("IMGBB_API_KEY is missing in .env");
  const base64 = imageData.replace(/^data:image\/\w+;base64,/, "");
  const result = await postForm(
    `https://api.imgbb.com/1/upload?key=${IMGBB_API_KEY}`,
    { image: base64 }
  );
  if (!result.success) throw new Error("ImgBB upload failed: " + JSON.stringify(result.error || result));
  return result.data.url;
}

function needsUpload(str) {
  return str.startsWith("data:image") || str.startsWith("blob:") ||
    str.includes("localhost") || str.includes("127.0.0.1");
}

async function resolvePublicUrl(imageUrl) {
  if (needsUpload(imageUrl)) {
    console.log("📤 Uploading to ImgBB...");
    const publicUrl = await uploadToImgBB(imageUrl);
    console.log("✅ Public URL:", publicUrl);
    return publicUrl;
  }
  return imageUrl;
}

// ── Descriptor keywords to enrich queries ───────────────────────────────────
const SHAPE_WORDS    = ["l-shaped", "l shaped", "sectional", "corner", "round", "oval", "square", "rectangular", "circular", "arc", "tripod", "ladder", "floating", "wall-mounted"];
const MATERIAL_WORDS = ["wooden", "wood", "marble", "metal", "glass", "fabric", "velvet", "leather", "rattan", "cane", "acrylic", "brass", "oak", "walnut", "teak"];
const COLOR_WORDS    = ["white", "black", "grey", "gray", "beige", "brown", "navy", "blue", "green", "pink", "yellow", "cream", "off-white", "charcoal", "gold"];
const STYLE_WORDS    = ["modern", "scandinavian", "minimalist", "bohemian", "industrial", "mid-century", "rustic", "contemporary", "classic", "luxury"];

// ── Core furniture categories ────────────────────────────────────────────────
const FURNITURE_CATEGORIES = [
  "sofa", "couch", "sectional", "loveseat",
  "coffee table", "side table", "console table", "dining table",
  "chair", "armchair", "accent chair", "recliner",
  "bookshelf", "bookcase", "shelving unit",
  "floor lamp", "table lamp", "pendant light", "chandelier",
  "rug", "carpet",
  "bed", "headboard", "wardrobe", "dresser", "cabinet",
  "tv unit", "tv stand", "entertainment unit",
  "ottoman", "pouf", "bench",
  "curtain", "blinds", "mirror",
  "plant pot", "vase", "cushion", "pillow",
];

function extractDescriptors(title) {
  const lower = title.toLowerCase();
  const descriptors = [];
  [...SHAPE_WORDS, ...MATERIAL_WORDS, ...COLOR_WORDS, ...STYLE_WORDS].forEach((word) => {
    if (lower.includes(word)) descriptors.push(word);
  });
  return [...new Set(descriptors)];
}

function detectCategory(title) {
  const lower = title.toLowerCase();
  for (const cat of FURNITURE_CATEGORIES) {
    if (lower.includes(cat)) return cat;
  }
  return null;
}

function buildRichQuery(title) {
  const category = detectCategory(title);
  const descriptors = extractDescriptors(title);
  if (!category) return null;
  const parts = [...new Set([...descriptors.slice(0, 3), category])];
  return parts.join(" ");
}

function scoreMatch(match) {
  if (!match.title) return 0;
  const lower = match.title.toLowerCase();
  let score = 0;
  if (FURNITURE_CATEGORIES.some((c) => lower.includes(c))) score += 10;
  [...SHAPE_WORDS, ...MATERIAL_WORDS, ...COLOR_WORDS, ...STYLE_WORDS].forEach((w) => {
    if (lower.includes(w)) score += 2;
  });
  if (match.price) score += 5;
  const junk = [/pictures?/i, /photos?/i, /tips?/i, /ideas?/i, /guide/i,
    /interior design/i, /how to/i, /\.com/i, /pinterest/i, /houzz/i];
  if (junk.some((p) => p.test(match.title))) score -= 20;
  return score;
}

function buildSmartQueries(lensData, context = {}) {
  const visualMatches  = lensData.visual_matches  || [];
  const relatedContent = lensData.related_content || [];
  const knowledgeGraph = lensData.knowledge_graph || {};

  const allMatches = [
    ...visualMatches,
    ...relatedContent,
    ...(knowledgeGraph.title ? [{ title: knowledgeGraph.title, price: null }] : []),
  ];

  console.log(`📊 Total Lens items to analyse: ${allMatches.length}`);

  const scored = allMatches
    .map((m) => ({ ...m, score: scoreMatch(m) }))
    .filter((m) => m.score > 0)
    .sort((a, b) => b.score - a.score);

  console.log("🏆 Top scored matches:", scored.slice(0, 5).map((m) => `"${m.title}" (${m.score})`));

  const usedCategories = new Set();
  const queries = [];

  for (const match of scored) {
    if (queries.length >= 3) break;
    const category = detectCategory(match.title || "");
    if (!category) continue;
    if (usedCategories.has(category)) continue;
    const richQuery = buildRichQuery(match.title);
    if (richQuery) {
      queries.push(richQuery);
      usedCategories.add(category);
      console.log(`✅ Query built: "${richQuery}" (from: "${match.title}")`);
    }
  }

  if (queries.length === 0) {
    console.log("⚠️ No good queries found, using smart fallbacks");
    return contextualizeShoppingQueries(
      ["L shaped sectional sofa", "wooden coffee table", "modern floor lamp"],
      context,
    );
  }

  return contextualizeShoppingQueries(queries, context);
}

/** Bias Lens-derived queries toward the user's style & room (matches the redesign brief). */
function contextualizeShoppingQueries(queries, { style, roomType } = {}) {
  const styleBit = (style && String(style).trim()) || "";
  const roomBit = (roomType && String(roomType).trim().toLowerCase()) || "";
  return queries.map((q) => {
    let out = q;
    if (styleBit) out = `${out} ${styleBit}`.trim();
    if (roomBit) out = `${out} ${roomBit}`.trim();
    return out;
  });
}

function numericBudget(budget) {
  const n = Number(budget);
  return Number.isFinite(n) && n > 0 ? n : null;
}

function productNumericPrice(p) {
  if (typeof p.extracted_price === "number" && Number.isFinite(p.extracted_price)) {
    return p.extracted_price;
  }
  if (typeof p.price === "number" && Number.isFinite(p.price)) {
    return p.price;
  }
  if (p.price != null && typeof p.price === "object") {
    const ex = p.price.extracted_value ?? p.price.value;
    if (typeof ex === "number" && Number.isFinite(ex)) return ex;
  }
  if (p.price == null || typeof p.price !== "string") return null;
  const digits = p.price.replace(/[^0-9.]/g, "");
  if (!digits) return null;
  const n = parseFloat(digits);
  return Number.isFinite(n) ? n : null;
}

/** Prefer in-budget items, then unknown price, then cheapest above budget (never return an empty grid if Google returned rows). */
function selectProductsForBudget(pool, budgetMax, limit) {
  if (budgetMax == null || !Number.isFinite(budgetMax) || budgetMax <= 0) {
    return pool.slice(0, limit);
  }
  const enriched = pool.map((item) => ({ item, v: productNumericPrice(item) }));
  const inBudget = enriched
    .filter((x) => x.v != null && x.v <= budgetMax)
    .sort((a, b) => a.v - b.v);
  const unknown = enriched.filter((x) => x.v == null);
  const over = enriched
    .filter((x) => x.v != null && x.v > budgetMax)
    .sort((a, b) => a.v - b.v);

  const out = [];
  for (const x of inBudget) {
    if (out.length >= limit) break;
    out.push(x.item);
  }
  for (const x of unknown) {
    if (out.length >= limit) break;
    out.push(x.item);
  }
  for (const x of over) {
    if (out.length >= limit) break;
    out.push(x.item);
  }
  return out;
}

function mapShoppingProduct(p) {
  const storeInfo = getStoreInfo(p.source);
  return {
    title: p.title,
    price: p.price,
    source: p.source,
    link: getDirectLink(p),
    thumbnail: p.thumbnail,
    storeColor: storeInfo.color,
    storeLogo: storeInfo.logo,
    rating: p.rating,
    reviews: p.reviews,
  };
}

function getDirectLink(item) {
  return item.product_link || item.sellers_link || item.link || "#";
}

function getStoreInfo(source) {
  const stores = {
    "amazon":    { color: "#FF9900", logo: "🛒" },
    "flipkart":  { color: "#2874F0", logo: "🛍️" },
    "ikea":      { color: "#0058A3", logo: "🪑" },
    "pepperfry": { color: "#F15A29", logo: "🛋️" },
    "myntra":    { color: "#FF3F6C", logo: "👗" },
    "nykaa":     { color: "#FC2779", logo: "💄" },
    "meesho":    { color: "#9B2EA0", logo: "🛍️" },
    "snapdeal":  { color: "#E40000", logo: "🏷️" },
  };
  const key = (source || "").toLowerCase();
  for (const [name, info] of Object.entries(stores)) {
    if (key.includes(name)) return info;
  }
  return { color: "#F3A49C", logo: "🏪" };
}

// ── ROUTE 1: Google Lens ─────────────────────────────────────────────────────
app.post("/api/lens", async (req, res) => {
  const { imageUrl } = req.body;
  if (!imageUrl) return res.status(400).json({ error: "imageUrl is required" });
  try {
    const publicUrl = await resolvePublicUrl(imageUrl);
    const url = new URL("https://serpapi.com/search.json");
    url.searchParams.set("engine", "google_lens");
    url.searchParams.set("url", publicUrl);
    url.searchParams.set("api_key", SERP_API_KEY);
    const data = await fetchJson(url.toString());
    if (data.error) return res.status(400).json({ error: data.error });
    const visualMatches = (data.visual_matches || []).slice(0, 10).map((item) => ({
      title: item.title, thumbnail: item.thumbnail,
      link: getDirectLink(item), source: item.source, price: item.price,
    }));
    const detectedItems = [...new Set(visualMatches.map((m) => m.title).filter(Boolean))];
    return res.json({ success: true, detectedItems, visualMatches });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ── ROUTE 2: Google Shopping ─────────────────────────────────────────────────
app.get("/api/shopping", async (req, res) => {
  const { q, country = "in" } = req.query;
  if (!q) return res.status(400).json({ error: "Query param 'q' is required" });
  try {
    const url = new URL("https://serpapi.com/search.json");
    url.searchParams.set("engine", "google_shopping");
    url.searchParams.set("q", q);
    url.searchParams.set("gl", country);
    url.searchParams.set("hl", "en");
    url.searchParams.set("api_key", SERP_API_KEY);
    const data = await fetchJson(url.toString());
    if (data.error) return res.status(400).json({ error: data.error });
    const products = (data.shopping_results || []).slice(0, 8).map((item) => {
      const storeInfo = getStoreInfo(item.source);
      return {
        title: item.title, price: item.price, source: item.source,
        link: getDirectLink(item), thumbnail: item.thumbnail,
        storeColor: storeInfo.color, storeLogo: storeInfo.logo,
        rating: item.rating, reviews: item.reviews,
      };
    });
    return res.json({ success: true, query: q, products });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
});

// ── ROUTE 3: Full Pipeline ───────────────────────────────────────────────────
app.post("/api/recommend", async (req, res) => {
  const {
    imageUrl,
    country = "in",
    budget,
    style,
    roomType,
  } = req.body;
  if (!imageUrl) return res.status(400).json({ error: "imageUrl is required" });

  const budgetMax = numericBudget(budget);
  const queryContext = { style, roomType };

  try {
    const publicUrl = await resolvePublicUrl(imageUrl);

    const lensUrl = new URL("https://serpapi.com/search.json");
    lensUrl.searchParams.set("engine", "google_lens");
    lensUrl.searchParams.set("url", publicUrl);
    lensUrl.searchParams.set("api_key", SERP_API_KEY);

    console.log("🔍 Running Google Lens...");
    const lensData = await fetchJson(lensUrl.toString());

    if (lensData.error) {
      console.error("❌ Lens error:", lensData.error);
      return res.status(400).json({ error: lensData.error });
    }

    const searchItems = buildSmartQueries(lensData, queryContext);
    console.log("🛍️ Final search queries:", searchItems);
    if (budgetMax != null) console.log(`💰 Budget cap (per item): ${budgetMax}`);

    const shoppingPromises = searchItems.map(async (itemName) => {
      const shopUrl = new URL("https://serpapi.com/search.json");
      shopUrl.searchParams.set("engine", "google_shopping");
      shopUrl.searchParams.set("q", itemName);
      shopUrl.searchParams.set("gl", country);
      shopUrl.searchParams.set("hl", "en");
      shopUrl.searchParams.set("api_key", SERP_API_KEY);
      // Do not send SerpApi max_price here: for gl=in it often yields empty shopping_results
      // or mismatches currency vs extracted_price. We filter in code instead.
      if (budgetMax != null) shopUrl.searchParams.set("sort_by", "1");

      try {
        const shopData = await fetchJson(shopUrl.toString());
        if (shopData.error) return { detectedItem: itemName, products: [] };

        const raw = shopData.shopping_results || [];
        const poolSize = budgetMax != null ? 40 : 12;
        const pool = raw.slice(0, poolSize);
        const picked = selectProductsForBudget(pool, budgetMax, 4);
        const products = picked.map(mapShoppingProduct);

        console.log(`✅ ${products.length} products for "${itemName}" (budget-aware: ${Boolean(budgetMax)}, raw=${raw.length})`);
        return { detectedItem: itemName, products };
      } catch (err) {
        return { detectedItem: itemName, products: [] };
      }
    });

    const recommendations = await Promise.all(shoppingPromises);
    console.log("🎉 Pipeline complete!");

    return res.json({
      success: true,
      imageUrl: publicUrl,
      detectedItems: searchItems,
      usedFallback: false,
      budgetMax,
      recommendations,
    });
  } catch (err) {
    console.error("Recommend error:", err.message);
    return res.status(500).json({ error: "Pipeline failed: " + err.message });
  }
});

app.get("/", (req, res) => res.json({ status: "DecorMate API running ✅" }));

app.listen(PORT, () => {
  console.log(`\n🚀 DecorMate backend running at http://localhost:${PORT}`);
  console.log(`   POST /api/lens       → Google Lens object detection`);
  console.log(`   GET  /api/shopping   → Google Shopping product search`);
  console.log(`   POST /api/recommend  → Full pipeline (Lens + Shopping)`);
  console.log(`   POST /api/vendors    → Nearby furniture stores\n`);
});