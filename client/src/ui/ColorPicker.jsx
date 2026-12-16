import { useState } from "react";
import { HexColorPicker } from "react-colorful";
import { PlusCircle, X } from "lucide-react";

export const ColorPicker = ({ colors, onColorsChange }) => {
  const [currentColor, setCurrentColor] = useState("#F3A49C");
  const [isPicking, setIsPicking] = useState(false);

  const addColor = () => {
    onColorsChange([...colors, currentColor]);
    setIsPicking(false);
  };

  const removeColor = (index) => {
    onColorsChange(colors.filter((_, i) => i !== index));
  };

  return (
    <div className="w-full flex flex-col gap-3">
      {/* Header */}
      <div className="flex items-center justify-start flex-wrap gap-3">
        <div className="text-gray-700 font-medium whitespace-nowrap">
          Select color theme:
        </div>

        {/* Color Chips */}
        <div className="flex items-center gap-2 overflow-x-auto py-1 px-2 rounded-lg bg-gray-50">
          {colors.map((color, idx) => (
            <div
              key={idx}
              className="flex items-center gap-2 bg-white border rounded-full px-3 py-1 shadow-sm flex-shrink-0"
            >
              <div
                className="w-6 h-6 rounded-full border"
                style={{ backgroundColor: color }}
              />
              <span className="text-gray-700 text-sm">{color}</span>
              <X
                className="w-4 h-4 cursor-pointer hover:text-red-500"
                onClick={() => removeColor(idx)}
              />
            </div>
          ))}
        </div>

        {/* Add Button */}
        <button
          onClick={() => setIsPicking(!isPicking)}
          className="flex items-center gap-2 bg-lightrose text-white px-4 py-2 rounded-full hover:bg-rose transition-colors"
        >
          <PlusCircle className="w-5 h-5" />
          {isPicking ? "Cancel" : "Add Color"}
        </button>
      </div>

      {/* Color Picker */}
      {isPicking && (
        <div className="flex flex-col items-center gap-3 bg-white p-4 border rounded-xl shadow-sm w-fit mx-auto">
          <HexColorPicker color={currentColor} onChange={setCurrentColor} />
          <button
            onClick={addColor}
            className="bg-green-600 text-white px-4 py-2 rounded-full hover:bg-green-700 transition-colors"
          >
            Add This Color
          </button>
        </div>
      )}
    </div>
  );
};
