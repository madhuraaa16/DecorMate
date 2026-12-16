import React from 'react';
import { StyleCard } from './StyleCard';

export const StyleSelector = ({ selectedStyle, onStyleSelect }) => {
  const styles = [
    { id: 'modern', title: 'Modern', image: '/images/modern.jpg' },
    { id: 'indian', title: 'Indian', image: '/images/indian room.jpg' },
    { id: 'bohemian', title: 'Bohemian', image: '/images/bohemian.jpg' },
    { id: 'asian', title: 'Asian', image: '/images/minimalist.jpg' },
    { id: 'rustic', title: 'Rustic', image: '/images/Rustic.jpeg' },
    { id: 'industrial', title: 'Industrial', image: '/images/industrial.jpg' },
    { id: 'mediterranean', title: 'Mediterranean', image: '/images/mediterranean.jpg' },
    { id: 'scandinavian', title: 'Scandinavian', image: '/images/scandinavian.jpg' },
  ];

  return (
    <div className="w-full">
      <h3 className="text-gray-700 font-medium mb-4">Select the style you want to reimagine your room in</h3>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {styles.map((style) => (
          <StyleCard
            key={style.id}
            image={style.image}
            title={style.title}
            isSelected={selectedStyle === style.id}
            onClick={() => onStyleSelect(style.id)}
          />
        ))}
      </div>
    </div>
  );
};