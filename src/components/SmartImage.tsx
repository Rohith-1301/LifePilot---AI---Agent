import React, { useState } from 'react';

interface SmartImageProps {
  src: string;
  alt: string;
  fallbackSrc?: string;
  className?: string;
  eager?: boolean;
}

export function SmartImage({
  src,
  alt,
  fallbackSrc = '/assets/illustrations/ai-assistant.svg',
  className = '',
  eager = false,
}: SmartImageProps) {
  const [imgSrc, setImgSrc] = useState(src);
  const [loaded, setLoaded] = useState(false);

  return (
    <img
      src={imgSrc}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      onLoad={() => setLoaded(true)}
      onError={() => {
        if (imgSrc !== fallbackSrc) setImgSrc(fallbackSrc);
      }}
      className={`transition-opacity duration-300 ${loaded ? 'opacity-100' : 'opacity-90'} ${className}`}
    />
  );
}
