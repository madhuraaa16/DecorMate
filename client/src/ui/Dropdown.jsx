import React, { useState } from "react";
import { ChevronDown } from "lucide-react";

export const Dropdown = ({
  placeholder,
  options = [],
  value,
  onChange,
}) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative w-full mb-4">
      {/* Dropdown button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="cursor-pointer w-full px-5 py-2 bg-white border-2 border-gray-300 rounded-full flex items-center justify-between text-gray-700 hover:border-gray-400 transition-colors"
      >
        {value || placeholder}
        <ChevronDown className="w-5 h-5 text-gray-500" />
      </button>

      {/* Options list */}
      {isOpen && (
        <ul className="absolute mt-1 w-full bg-white border-2 border-gray-300 rounded-xl shadow-lg z-10 max-h-60 overflow-auto">
          {options.map((option, idx) => (
            <li
              key={idx}
              className="px-5 py-2 text-black hover:bg-gray-100 cursor-pointer"
              onClick={() => {
                onChange(option);   // 🔑 SEND VALUE TO PARENT
                setIsOpen(false);
              }}
            >
              {option}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
