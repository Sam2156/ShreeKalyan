import React, { useState } from 'react';
import { SOCIETY_CREST_URL } from '../data/initialData';

interface SocietyCrestProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export const SocietyCrest: React.FC<SocietyCrestProps> = ({ size = 'md', className = '' }) => {
  const [imgFailed, setImgFailed] = useState(false);

  const sizeClass =
    size === 'lg' ? 'w-12 h-12' : size === 'sm' ? 'w-8 h-8' : 'w-10 h-10';

  if (imgFailed) {
    return (
      <div
        className={`${sizeClass} rounded-full bg-light-primary dark:bg-dark-primary text-light-on-primary dark:text-dark-on-primary flex items-center justify-center font-headline font-bold border border-light-outline-variant dark:border-dark-outline-variant shrink-0 ${className}`}
        aria-label="Shree Kalyan Bungalows Parivar Crest"
      >
        <span className={size === 'sm' ? 'text-xs' : 'text-sm'}>SK</span>
      </div>
    );
  }

  return (
    <img
      src={SOCIETY_CREST_URL}
      alt="Shree Kalyan Bungalows Parivar Crest"
      referrerPolicy="no-referrer"
      onError={() => setImgFailed(true)}
      className={`${sizeClass} rounded-full object-cover bg-light-surface-container-lowest border border-light-outline-variant dark:border-dark-outline-variant shrink-0 ${className}`}
    />
  );
};
