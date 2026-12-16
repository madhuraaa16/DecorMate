import React, { useState, useRef, useEffect } from "react";
import { motion } from "framer-motion";
import { ImageUpload } from "../ui/ImageUpload";
import { StyleSelector } from "../ui/StyleSelector";
import { Dropdown } from "../ui/Dropdown";
import { BudgetSlider } from "../ui/BudgetSlider";
import { LocationInput } from "../ui/LocationInput";
import { RequirementsInput } from "../ui/RequirementsInput";
import { useNavigate } from "react-router-dom";

const UploadData = () => {
  const [isGenerating, setIsGenerating] = useState(false);
  const [selectedStyle, setSelectedStyle] = useState("modern");
  const [roomType, setRoomType] = useState("");
  const [budget, setBudget] = useState(2000);
  const [location, setLocation] = useState("");
  const [locationCoords, setLocationCoords] = useState(null); // { lat, lng } | null
  const [requirements, setRequirements] = useState("");
  const [uploadedImage, setUploadedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);

  // Masking states
  const [isDrawing, setIsDrawing] = useState(false);
  const [brushSize, setBrushSize] = useState(30);
  const [tool, setTool] = useState("brush");
  const [showMaskingCanvas, setShowMaskingCanvas] = useState(false);

  const canvasRef = useRef(null);
  const imageRef = useRef(null);
  const navigate = useNavigate();

  const handleLocationChange = (text, coords) => {
    setLocation(text);
    setLocationCoords(coords); // null while typing, {lat,lng} after autocomplete pick
  };

  // Handle image upload from ImageUpload component
  const handleImageUpload = (file) => {
    setUploadedImage(file);
    setImagePreview(URL.createObjectURL(file));
    setShowMaskingCanvas(false); // Reset masking when new image uploaded
  };

  // Initialize canvas when masking is enabled
  useEffect(() => {
    if (imagePreview && showMaskingCanvas && canvasRef.current) {
      const img = new Image();
      img.onload = () => {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext("2d");

        // Set canvas size
        const maxWidth = 600;
        const scale = Math.min(1, maxWidth / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;

        // Draw image
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        imageRef.current = img;
      };
      img.src = imagePreview;
    }
  }, [imagePreview, showMaskingCanvas]);

  const startDrawing = (e) => {
    setIsDrawing(true);
    draw(e);
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const draw = (e) => {
    if (!isDrawing && e.type !== "mousedown" && e.type !== "touchstart") return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();

    let x, y;
    if (e.type.includes("touch")) {
      const touch = e.touches[0];
      x = touch.clientX - rect.left;
      y = touch.clientY - rect.top;
    } else {
      x = e.clientX - rect.left;
      y = e.clientY - rect.top;
    }

    // Scale coordinates
    x = (x / rect.width) * canvas.width;
    y = (y / rect.height) * canvas.height;

    if (tool === "brush") {
      ctx.fillStyle = "rgba(255, 0, 0, 0.4)";
      ctx.beginPath();
      ctx.arc(x, y, brushSize, 0, Math.PI * 2);
      ctx.fill();
    } else if (tool === "eraser") {
      ctx.save();
      ctx.globalCompositeOperation = "destination-out";
      ctx.beginPath();
      ctx.arc(x, y, brushSize, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (imageRef.current) {
        ctx.globalCompositeOperation = "destination-over";
        ctx.drawImage(imageRef.current, 0, 0, canvas.width, canvas.height);
        ctx.globalCompositeOperation = "source-over";
      }
    }
  };

  const clearMask = () => {
    if (canvasRef.current && imageRef.current) {
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(imageRef.current, 0, 0, canvas.width, canvas.height);
    }
  };

  const getMaskDataURL = () => {
    if (!canvasRef.current || !showMaskingCanvas) return null;

    const canvas = canvasRef.current;
    const maskCanvas = document.createElement("canvas");
    maskCanvas.width = canvas.width;
    maskCanvas.height = canvas.height;
    const maskCtx = maskCanvas.getContext("2d");

    const imageData = canvas
      .getContext("2d")
      .getImageData(0, 0, canvas.width, canvas.height);
    const data = imageData.data;

    // Black = preserve, White = change
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      if (r > 150 && g < 100 && b < 100) {
        data[i] = 0;
        data[i + 1] = 0;
        data[i + 2] = 0;
        data[i + 3] = 255;
      } else {
        data[i] = 255;
        data[i + 1] = 255;
        data[i + 2] = 255;
        data[i + 3] = 255;
      }
    }

    maskCtx.putImageData(imageData, 0, 0);
    return maskCanvas.toDataURL("image/png");
  };

  const handleGenerate = async () => {
    if (isGenerating) return;

    if (!uploadedImage) {
      alert("Please upload an image first!");
      return;
    }

    setIsGenerating(true);

    if (!selectedStyle || !roomType) {
      alert("Please fill all required fields!");
      return;
    }

    const formData = new FormData();
    formData.append("image", uploadedImage);
    formData.append("style", selectedStyle);
    formData.append("room_type", roomType);

    // Add mask if masking was used
    if (showMaskingCanvas) {
      const maskDataURL = getMaskDataURL();
      if (maskDataURL) {
        const maskBlob = await (await fetch(maskDataURL)).blob();
        formData.append("mask", maskBlob, "mask.png");
      }
    }

    try {
      console.log("Sending request to backend...");

      const response = await fetch(
        "https://meghann-micropaleontologic-rhett.ngrok-free.dev/generate-image",
        {
          method: "POST",
          headers: {
            "ngrok-skip-browser-warning": "true",
          },
          body: formData,
        },
      );

      console.log("Response status:", response.status);

      if (!response.ok) {
        const errorText = await response.text();
        console.error("Backend error:", errorText);
        alert(`Failed to generate image: ${errorText}`);
        return;
      }

      // 🔥 IMPORTANT CHANGE HERE
      const aiBlob = await response.blob();
      const aiImageURL = URL.createObjectURL(aiBlob);
      const originalImageURL = URL.createObjectURL(uploadedImage);

      navigate("/results", {
        state: {
          originalImage: originalImageURL,
          aiImage: aiImageURL,
          locationCoords: locationCoords
            ? `${locationCoords.lat},${locationCoords.lng}`
            : null,
          locationDisplay: location || null,
          selectedStyle, // ✅ add this
          roomType, // ✅ add this
          budget, // ✅ optional but useful
        },
      });
    } catch (err) {
      console.error("Error:", err);
      alert(`Unexpected error: ${err.message}`);
    } finally {
      setIsGenerating(false); // ✅ always unlocks even on error
    }
  };

  return (
    <div className="min-h-screen w-full bg-white">
      {/* Header */}
      <div className="flex justify-between p-6">
        <span className="cursor-pointer" onClick={() => navigate("/")}>
          <svg
            width="36"
            height="44"
            viewBox="0 0 56 64"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M25.8221 31.9883C9.96457 31.9709 2.75375 20.7431 2.55631 7.48781C2.51435 4.91245 4.36353 3.47917 6.67329 3.47917H25.1638C39.5913 3.47917 52.9415 15.0623 53.4442 32C52.9415 48.9435 39.5913 60.5208 25.1578 60.5208H6.67313C4.36337 60.5208 2.51419 59.0875 2.55615 56.5122C2.75359 43.2626 9.96441 32.0291 25.822 32.0117L33.266 32C40.8771 31.9775 47.0659 37.9669 47.089 45.3777C47.089 45.4009 47.089 45.4244 47.089 45.4477V49.7942"
              stroke="#F3A49C"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <span className="text-4xl font-bold text-rose mt-12">
          Experience the magic of AI Remodeling
        </span>
        <div className="w-14 h-14 rounded-full flex items-center justify-center">
          <svg
            width="48"
            height="48"
            viewBox="0 0 90 90"
            xmlns="http://www.w3.org/2000/svg"
          >
            <image
              href="data:image/png;base64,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"
              width="90"
              height="90"
              preserveAspectRatio="xMidYMid slice"
            />
          </svg>
        </div>
      </div>

      {/* Main Content */}
      <div className="px-12 pb-6">
        {/* Title Section */}
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <p className="text-gray-600 text-base">
            Transform any room, choose a style, and watch as AI instantly
            reimagines your environment
          </p>
        </motion.div>

        {/* Main Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          {/* Left Column - Upload & Masking */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="space-y-6"
          >
            {/* Your existing ImageUpload component */}
            <ImageUpload onImageUpload={handleImageUpload} />

            {/* Masking Section - Shows below upload when image is uploaded */}
            {imagePreview && (
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full"
              >
                {!showMaskingCanvas ? (
                  // Show button to enable masking
                  <div className="bg-gradient-to-br bg-rose-100 rounded-3xl p-6 border-2 border-rose-200">
                    <h3 className="text-gray-700 font-semibold mb-2">
                      Want to preserve specific objects?
                    </h3>
                    <p className="text-gray-600 text-sm mb-4">
                      Paint over furniture or items you want to keep unchanged
                      (optional)
                    </p>
                    <button
                      onClick={() => setShowMaskingCanvas(true)}
                      className="w-full py-3 bg-gradient-to-r bg-lightrose text-white rounded-full font-semibold hover:bg-rose transition shadow-md"
                    >
                      🎨 Mark Objects to Preserve
                    </button>
                  </div>
                ) : (
                  // Show masking canvas
                  <div className="bg-white rounded-3xl p-6 border-2 border-rose-200 shadow-lg">
                    <div className="flex justify-between items-center mb-4">
                      <h3 className="text-gray-700 font-semibold">
                        Mark areas to preserve
                      </h3>
                      <button
                        onClick={() => setShowMaskingCanvas(false)}
                        className="text-gray-500 hover:text-gray-700 text-sm"
                      >
                        ✕ Close
                      </button>
                    </div>

                    <p className="text-sm text-gray-600 mb-4">
                      🖌️ Paint over objects you want to keep unchanged
                    </p>

                    {/* Tool Selection */}
                    <div className="flex gap-2 mb-4">
                      <button
                        onClick={() => setTool("brush")}
                        className={`flex-1 py-2 px-3 rounded-xl font-medium text-sm transition ${
                          tool === "brush"
                            ? "bg-gradient-to-r from-rose to-rose-200 text-white shadow-md"
                            : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                      >
                        🖌️ Brush
                      </button>
                      <button
                        onClick={() => setTool("eraser")}
                        className={`flex-1 py-2 px-3 rounded-xl font-medium text-sm transition ${
                          tool === "eraser"
                            ? "bg-gradient-to-r from-rose to-rose-200 text-white shadow-md"
                            : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                        }`}
                      >
                        🧹 Eraser
                      </button>
                      <button
                        onClick={clearMask}
                        className="py-2 px-3 bg-red-100 text-red-600 rounded-xl hover:bg-red-200 transition font-medium text-sm"
                      >
                        Clear
                      </button>
                    </div>

                    {/* Brush Size */}
                    <div className="mb-4">
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Brush Size: {brushSize}px
                      </label>
                      <input
                        type="range"
                        min="10"
                        max="80"
                        value={brushSize}
                        onChange={(e) => setBrushSize(parseInt(e.target.value))}
                        className="w-full h-2 bg-gray-200 rounded-lg appearance-none cursor-pointer accent-rose"
                      />
                    </div>

                    {/* Canvas */}
                    <div className="border-2 rounded-2xl overflow-hidden bg-gray-50">
                      <canvas
                        ref={canvasRef}
                        onMouseDown={startDrawing}
                        onMouseMove={draw}
                        onMouseUp={stopDrawing}
                        onMouseLeave={stopDrawing}
                        onTouchStart={startDrawing}
                        onTouchMove={draw}
                        onTouchEnd={stopDrawing}
                        className="w-full cursor-crosshair"
                        style={{ touchAction: "none" }}
                      />
                    </div>

                    <div className="mt-3 bg-purple-50 rounded-xl p-3">
                      <p className="text-xs text-purple-700">
                        💡 <strong>Tip:</strong> Red areas will remain unchanged
                        in the final design
                      </p>
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </motion.div>

          {/* Right Column - Options */}
          <motion.div
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.3 }}
            className="space-y-6"
          >
            <StyleSelector
              selectedStyle={selectedStyle}
              onStyleSelect={setSelectedStyle}
            />

            <Dropdown
              placeholder="Select type of room"
              options={[
                "Living room",
                "Bedroom",
                "Study room",
                "Kitchen",
                "Dining room",
                "Balcony",
              ]}
              value={roomType}
              onChange={setRoomType}
            />

            <BudgetSlider budget={budget} onBudgetChange={setBudget} />

            <LocationInput
              location={location}
              onLocationChange={handleLocationChange}
            />

            {/* Generate Button */}
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleGenerate}
              className="cursor-pointer w-full py-3 bg-lightrose text-white rounded-full font-semibold text-md hover:bg-rose transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Generate
            </motion.button>
          </motion.div>
        </div>
      </div>
      {isGenerating && (
        <div className="fixed inset-0 z-50 flex items-center justify-center backdrop-blur-md bg-black/30">
          <div className="loader flex flex-col items-center">
            <span className="loader-text">Generating...</span>
            <span className="load"></span>
          </div>
        </div>
      )}
    </div>
  );
};

export default UploadData;
