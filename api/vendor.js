const express = require("express");
const axios = require("axios");

const router = express.Router();

const isValidLocation = (loc) => /^-?\d+(\.\d+)?,-?\d+(\.\d+)?$/.test(loc);

router.post("/vendors", async (req, res) => {
  try {
    const { location } = req.body;

    // ── Debug: log exactly what arrived ──────────────────────────────────────
    console.log("📍 /api/vendors called");
    console.log("   Raw body:", req.body);
    console.log("   Location string:", location);
    console.log(
      "   API Key present:",
      process.env.GOOGLE_MAPS_BACKEND_API_KEY
        ? process.env.GOOGLE_MAPS_BACKEND_API_KEY.slice(0, 6) + "..."
        : "❌ MISSING"
    );

    if (!location) {
      return res.status(400).json({ error: "Location is required (lat,lng)" });
    }

    if (!isValidLocation(location)) {
      return res.status(400).json({
        error: `Invalid location format. Got: "${location}". Expected: lat,lng`,
      });
    }

    // ── Call Google Places Nearby Search ─────────────────────────────────────
    // NOTE: server.js logs GOOGLE_MAPS_BACKEND_API_KEY — use the same var name
    const API_KEY = process.env.GOOGLE_MAPS_BACKEND_API_KEY;

    if (!API_KEY) {
      console.error("❌ GOOGLE_MAPS_BACKEND_API_KEY is not set in .env");
      return res.status(500).json({
        error: "Server misconfiguration: Google Maps API key is missing.",
      });
    }

    console.log(`   Searching near: ${location} with radius 10000m`);

    const response = await axios.get(
      "https://maps.googleapis.com/maps/api/place/nearbysearch/json",
      {
        params: {
          location,
          radius: 10000,
          keyword: "furniture showroom home decor interior",
          key: API_KEY,
        },
      }
    );

    // ── Debug: log raw Google response ───────────────────────────────────────
    console.log("   Google Places status:", response.data.status);
    console.log("   Raw results count:", response.data.results?.length ?? 0);
    if (response.data.error_message) {
      console.error("   Google error_message:", response.data.error_message);
    }

    // ── Handle Google-level errors ───────────────────────────────────────────
    // Status is NOT "OK" or "ZERO_RESULTS" → something is wrong with the key/request
    const status = response.data.status;
    if (status !== "OK" && status !== "ZERO_RESULTS") {
      return res.status(500).json({
        error: `Google Places API error: ${status} — ${response.data.error_message || "No details"}`,
      });
    }

    const results = response.data.results || [];

    const vendors = results
      .filter((shop) => shop.geometry?.location)
      .map((shop) => ({
        placeId: shop.place_id,
        name: shop.name,
        address: shop.vicinity,
        rating: shop.rating ?? "N/A",
        openNow: shop.opening_hours?.open_now ?? false,
        lat: shop.geometry.location.lat,
        lng: shop.geometry.location.lng,
      }));

    console.log(`✅ Returning ${vendors.length} vendors`);

    return res.json({ count: vendors.length, vendors });
  } catch (error) {
    console.error(
      "❌ Google Places API Error:",
      error.response?.data || error.message
    );
    return res.status(500).json({
      error: error.response?.data || error.message,
    });
  }
});

module.exports = router;