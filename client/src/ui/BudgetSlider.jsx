import React from 'react';

export const BudgetSlider = ({ budget, onBudgetChange }) => {
  return (
    <div className="w-full mb-6">
      <h3 className="text-gray-700 font-medium mb-2">Select your budget for getting product recommendations</h3>
      <div className="px-2">
        <input
          type="range"
          min="500"
          max="100000"
          value={budget}
          onChange={(e) => onBudgetChange(parseInt(e.target.value))}
          className="w-full h-2 bg-gradient-to-r from-lightrose to-rose rounded-full appearance-none cursor-pointer slider"
          style={{
            background: `linear-gradient(to right, #fda4af 0%, #fb7185 ${((budget - 500) / 99500) * 100}%, #fecdd3 ${((budget - 500) / 99500) * 100}%, #fecdd3 100%)`
          }}
        />
        <div className="flex justify-between text-xs text-gray-600 mt-2">
          <span>₹500</span>
          <span className="font-semibold text-gray-800">₹{budget.toLocaleString()}</span>
          <span>₹1,00,000</span>
        </div>
      </div>
      <style jsx>{`
        .slider::-webkit-slider-thumb {
          appearance: none;
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: white;
          border: 3px solid #fb7185;
          cursor: pointer;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
        
        .slider::-moz-range-thumb {
          width: 20px;
          height: 20px;
          border-radius: 50%;
          background: white;
          border: 3px solid #fb7185;
          cursor: pointer;
          box-shadow: 0 2px 4px rgba(0,0,0,0.1);
        }
      `}</style>
    </div>
  );
};