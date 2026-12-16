import React, { useEffect, useRef } from "react";
import { MapPin } from "lucide-react";

/**
 * LocationInput
 * ─────────────
 * Renders a text input with Google Places Autocomplete.
 * Calls onLocationChange(displayText, { lat, lng }) on selection,
 * or onLocationChange(displayText, null) while the user is typing.
 *
 * Props
 * ─────
 * location          string  – controlled display value
 * onLocationChange  fn      – (displayText: string, coords: {lat,lng}|null) => void
 */
export const LocationInput = ({ location, onLocationChange }) => {
  const inputRef = useRef(null);
  const autocompleteRef = useRef(null);

  useEffect(() => {
    // Wait for the Google Maps JS SDK to be ready.
    // The script tag (with your API key + libraries=places) must be in index.html.
    const initAutocomplete = () => {
      if (!window.google?.maps?.places) return;
      if (autocompleteRef.current) return; // already initialised

      const ac = new window.google.maps.places.Autocomplete(inputRef.current, {
        types: ["geocode"],         // cities, regions, addresses
        fields: ["geometry", "formatted_address"],
      });

      ac.addListener("place_changed", () => {
        const place = ac.getPlace();
        if (!place.geometry?.location) {
          // User typed something but didn't pick a suggestion
          onLocationChange(inputRef.current.value, null);
          return;
        }
        const coords = {
          lat: place.geometry.location.lat(),
          lng: place.geometry.location.lng(),
        };
        onLocationChange(place.formatted_address, coords);
      });

      autocompleteRef.current = ac;
    };

    // SDK might already be loaded (e.g. dev hot-reload)
    if (window.google?.maps?.places) {
      initAutocomplete();
    } else {
      // Poll until the SDK loads (max ~5 s)
      const intervalId = setInterval(() => {
        if (window.google?.maps?.places) {
          clearInterval(intervalId);
          initAutocomplete();
        }
      }, 200);
      return () => clearInterval(intervalId);
    }
  }, []);

  return (
    <div className="w-full mb-6">
      <h3 className="text-gray-700 font-medium mb-2">
        Enter your location to get nearby home decor supplier contacts
      </h3>
      <div className="relative">
        <MapPin className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-500 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={location}
          onChange={(e) => onLocationChange(e.target.value, null)}
          placeholder="Start typing a city or address…"
          className="w-full pl-12 pr-5 py-3 text-black bg-white border-2 border-gray-300 rounded-full focus:outline-none focus:border-rose transition-colors"
        />
      </div>
    </div>
  );
};