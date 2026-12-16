import React from 'react';

export const RequirementsInput = ({ requirements, onRequirementsChange }) => {
  return (
    <div className="w-full mb-4">
      <h3 className="text-gray-700 font-medium mb-2">Enter the objects that you wish to keep the same</h3>
      <textarea
        value={requirements}
        onChange={(e) => onRequirementsChange(e.target.value)}
        placeholder="ex. Rug, Centre Table..."
        className="w-full text-black px-5 py-3 bg-white border-2 border-gray-300 rounded-2xl focus:outline-none focus:border-rose transition-colors resize-none h-24"
      />
    </div>
  );
};