import React from 'react';
import { motion } from 'framer-motion';

export const StyleCard = ({ image, title, isSelected, onClick }) => {
  return (
    <motion.div
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      className={`cursor-pointer rounded-xl shadow overflow-hidden transition-all ${
        isSelected ? 'ring-2 ring-rose' : 'ring-transparent'
      }`}
    >
      <img src={image} alt={title} className="w-full h-24 object-cover" />
      <div className={`text-center py-2 text-sm font-medium ${
        isSelected ? 'bg-rose text-white' : 'bg-white text-gray-700'
      }`}>
        {title}
      </div>
    </motion.div>
  );
};