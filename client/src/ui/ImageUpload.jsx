import React, { useState } from "react";
import { motion } from "framer-motion";
import { Upload } from "lucide-react";

export const ImageUpload = ({ onImageUpload }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [preview, setPreview] = useState(null);

  const handleFile = (file) => {
    if (!file) return;

    // create preview URL
    const previewUrl = URL.createObjectURL(file);
    setPreview(previewUrl);

    // send actual file to parent
    onImageUpload(file);
  };

  return (
    <div className="w-full">
      <h3 className="text-gray-700 font-medium mb-4">
        Upload your room image
      </h3>

      <motion.div
        whileHover={{ scale: 1.01 }}
        className={`border-2 border-dashed rounded-3xl p-6 h-[300px] flex items-center justify-center cursor-pointer transition-colors ${
          isDragging
            ? "border-rose-400 bg-rose-50"
            : "border-gray-300 bg-white"
        }`}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFile(e.dataTransfer.files[0]);
        }}
        onClick={() => document.getElementById("file-input").click()}
      >
        {preview ? (
          <img
            src={preview}
            alt="Room preview"
            className="w-full h-full object-cover rounded-2xl"
          />
        ) : (
          <div className="flex flex-col items-center">
            <div className="w-16 h-16 bg-gray-200 rounded-full flex items-center justify-center mb-4">
              <Upload className="w-8 h-8 text-gray-600" />
            </div>
            <p className="text-gray-600 text-center text-sm">
              Choose file or drag and drop
              <br />
              Max 5MB • JPG, PNG only
            </p>
          </div>
        )}

        <input
          id="file-input"
          type="file"
          className="hidden"
          accept="image/png, image/jpeg"
          onChange={(e) => handleFile(e.target.files[0])}
        />
      </motion.div>
    </div>
  );
};
