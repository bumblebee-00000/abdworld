'use client';

import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type { Product } from '@/types';

interface ProductImageShowcaseProps {
  product: Product;
}

export default function ProductImageShowcase({ product }: ProductImageShowcaseProps) {
  const images = [product.main_image, ...product.images].filter(Boolean);
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (images.length < 2) return;
    const interval = window.setInterval(() => {
      setActiveIndex((current) => (current + 1) % images.length);
    }, 4200);
    return () => window.clearInterval(interval);
  }, [images.length]);

  if (images.length === 0) {
    return <div className="h-full w-full bg-emerald-950" />;
  }

  const mainImage = images[activeIndex];
  const accentImage = images[(activeIndex + 1) % images.length];

  return (
    <>
      <div className="absolute right-4 top-4 z-10 h-14 w-14 animate-float-slow overflow-hidden rounded-full border border-white/60 bg-white/70 shadow-lg backdrop-blur-sm">
        <AnimatePresence initial={false} mode="sync">
          <motion.img
            key={`accent-${accentImage}`}
            src={accentImage}
            alt=""
            initial={{ opacity: 0, scale: 1.06 }}
            animate={{ opacity: 0.95, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 h-full w-full object-cover"
            loading="lazy"
          />
        </AnimatePresence>
      </div>
      <div className="relative h-40 w-40 overflow-hidden rounded-full border-4 border-white/70 shadow-[0_10px_30px_rgba(0,0,0,0.18)] transition-transform duration-700 group-hover:scale-105">
        <AnimatePresence initial={false} mode="sync">
          <motion.img
            key={`main-${mainImage}`}
            src={mainImage}
            alt={product.name}
            initial={{ opacity: 0, scale: 1.04 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-0 h-full w-full object-cover"
            loading="lazy"
          />
        </AnimatePresence>
      </div>
    </>
  );
}
