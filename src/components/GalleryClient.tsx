'use client';

import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import Link from 'next/link';
import Navigation from '@/components/Navigation';
import { toRoman } from '@/lib/canticas';
import { titleCase, type PlateData, type PlateImage } from '@/lib/image-helpers';
import { lightboxFocus } from '@/lib/lightbox-focus';

type Cantica = 'all' | 'inferno' | 'purgatorio' | 'paradiso';

type ImageItem = PlateData & { picture: PlateImage };

const canticaColors = {
  inferno: 'from-red-900/80 to-red-950/90',
  purgatorio: 'from-amber-800/80 to-amber-900/90',
  paradiso: 'from-sky-700/80 to-indigo-900/90',
};

const canticaLabels = {
  inferno: 'Inferno',
  purgatorio: 'Purgatorio',
  paradiso: 'Paradiso',
};

const SWIPE_THRESHOLD = 48;

export default function GalleryClient({ plates }: { plates: ImageItem[] }) {
  const [activeFilter, setActiveFilter] = useState<Cantica>('all');
  const [selectedImage, setSelectedImage] = useState<ImageItem | null>(null);
  const swipeStart = useRef<{ x: number; y: number } | null>(null);

  const images = useMemo(() => {
    return plates.filter(
      (img) => activeFilter === 'all' || img.cantica === activeFilter
    );
  }, [activeFilter, plates]);

  const counts = useMemo(() => {
    const all = plates;
    return {
      all: all.length,
      inferno: all.filter((img) => img.cantica === 'inferno').length,
      purgatorio: all.filter((img) => img.cantica === 'purgatorio').length,
      paradiso: all.filter((img) => img.cantica === 'paradiso').length,
    };
  }, [plates]);

  const navigateImage = useCallback((direction: 'prev' | 'next') => {
    if (!selectedImage) return;
    const currentIndex = images.findIndex((img) => img.imageNumber === selectedImage.imageNumber);
    if (currentIndex === -1) return;

    const newIndex = direction === 'next'
      ? (currentIndex + 1) % images.length
      : (currentIndex - 1 + images.length) % images.length;
    setSelectedImage(images[newIndex]);
  }, [selectedImage, images]);

  const lightboxOpen = selectedImage !== null;
  useEffect(() => {
    if (!lightboxOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [lightboxOpen]);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!selectedImage) return;

      if (e.key === 'Escape') {
        setSelectedImage(null);
      } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        navigateImage('next');
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        navigateImage('prev');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedImage, navigateImage]);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1) {
      swipeStart.current = null;
      return;
    }
    swipeStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start || e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - start.x;
    const dy = e.changedTouches[0].clientY - start.y;
    if (Math.abs(dx) >= SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy) * 1.5) {
      navigateImage(dx < 0 ? 'next' : 'prev');
    }
  };

  return (
    <>
      <Navigation />
      <main className="min-h-screen bg-background">
        {/* Hero Section */}
        <div className="pt-24 pb-12 border-b border-border">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-4">
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-bold text-foreground tracking-tight">
              Illustrations
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground max-w-2xl">
              Gustave Doré&apos;s {counts.all} engravings for the Divine Comedy, made between 1857 and 1868, shown here in color.
            </p>
          </div>
        </div>

        {/* Filter Tabs */}
        <div className="sticky top-20 z-40 bg-background/95 backdrop-blur-sm border-b border-border">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="flex items-center py-4 gap-2 overflow-x-auto">
              {(['all', 'inferno', 'purgatorio', 'paradiso'] as const).map((filter) => (
                <button
                  key={filter}
                  onClick={() => setActiveFilter(filter)}
                  className={`px-5 py-2.5 rounded-full font-medium text-sm transition-all duration-300 whitespace-nowrap ${
                    activeFilter === filter
                      ? 'bg-brand text-primary-foreground shadow-md'
                      : 'bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground'
                  }`}
                >
                  {filter === 'all' ? 'All' : canticaLabels[filter]}
                  <span className={`ml-2 ${activeFilter === filter ? 'opacity-80' : 'opacity-60'}`}>
                    ({counts[filter]})
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Gallery Grid */}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {images.map((image) => (
              <div
                key={image.imageNumber}
                role="button"
                tabIndex={0}
                aria-label={`View larger: ${titleCase(image.title)}`}
                className="group relative cursor-pointer rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                onClick={() => setSelectedImage(image)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setSelectedImage(image);
                  }
                }}
              >
                <div className="relative aspect-[3/4] overflow-hidden rounded-sm bg-muted border border-border hover:border-primary/50 transition-all duration-500 shadow-sm hover:shadow-xl">
                  <img
                    src={image.picture.small}
                    alt={titleCase(image.title)}
                    loading="lazy"
                    className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                  />

                  {/* Gradient overlay */}
                  <div className={`absolute inset-0 bg-gradient-to-t ${canticaColors[image.cantica as keyof typeof canticaColors]} opacity-0 group-hover:opacity-100 transition-opacity duration-500`} />

                  {/* Content overlay */}
                  <div className="absolute inset-0 p-4 flex flex-col justify-end opacity-0 group-hover:opacity-100 transition-all duration-500 translate-y-2 group-hover:translate-y-0">
                    <div className="text-white space-y-1">
                      <span className="text-sm opacity-80">
                        {canticaLabels[image.cantica as keyof typeof canticaLabels]}, Canto {toRoman(image.canto)}
                      </span>
                      <h3 className="text-lg font-bold leading-tight line-clamp-2">
                        {titleCase(image.title)}
                      </h3>
                    </div>
                  </div>

                  {/* View icon */}
                  <div className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/90 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-300 scale-75 group-hover:scale-100">
                    {/* Dark on the white circle in both themes */}
                    <svg className="w-5 h-5 text-neutral-900" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
                    </svg>
                  </div>
                </div>

                {/* Image number badge */}
                <div className="absolute -top-2 -left-2 w-8 h-8 rounded-full bg-card border border-border flex items-center justify-center text-xs font-bold text-muted-foreground shadow-sm">
                  {image.imageNumber}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Lightbox */}
        {selectedImage && (
          <div
            ref={lightboxFocus}
            role="dialog"
            aria-modal="true"
            aria-label={titleCase(selectedImage.title)}
            tabIndex={-1}
            className="fixed inset-0 z-50 bg-black/95 animate-lightbox-in outline-none"
            onClick={() => setSelectedImage(null)}
          >
            <div className="absolute inset-0 flex items-center justify-center p-4 md:p-8">
              <div
                className="relative max-w-6xl w-full max-h-full flex flex-col lg:flex-row gap-4 lg:gap-8 animate-lightbox-content"
                onClick={(e) => e.stopPropagation()}
              >
                {/* Image Container */}
                <div
                  className="relative flex-1 min-h-0"
                  onTouchStart={handleTouchStart}
                  onTouchEnd={handleTouchEnd}
                >
                  <div className="relative h-[46vh] lg:h-[80vh] w-full">
                    <img
                      src={selectedImage.picture.src}
                      alt={titleCase(selectedImage.title)}
                      className="absolute inset-0 h-full w-full object-contain"
                    />
                  </div>
                </div>

                {/* Details Panel */}
                <div className="lg:w-80 xl:w-96 flex-shrink-0 bg-card/95 backdrop-blur-sm rounded-sm p-5 lg:p-8 space-y-5 lg:space-y-6 overflow-y-auto max-h-[42vh] lg:max-h-[80vh]">
                  {/* Mobile prev/next controls */}
                  <div className="flex items-center justify-between gap-2 md:hidden">
                    <button
                      type="button"
                      onClick={() => navigateImage('prev')}
                      aria-label="Previous illustration"
                      className="inline-flex items-center gap-1.5 rounded-sm border border-border px-3 py-1.5 text-sm text-foreground hover:bg-muted transition-colors"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                      </svg>
                      <span>Previous</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateImage('next')}
                      aria-label="Next illustration"
                      className="inline-flex items-center gap-1.5 rounded-sm border border-border px-3 py-1.5 text-sm text-foreground hover:bg-muted transition-colors"
                    >
                      <span>Next</span>
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </button>
                  </div>

                  {/* Title */}
                  <div>
                    <h2 className="text-2xl lg:text-3xl font-bold text-foreground leading-tight">
                      {titleCase(selectedImage.title)}
                    </h2>
                    <p className="text-muted-foreground mt-1">
                      {canticaLabels[selectedImage.cantica as keyof typeof canticaLabels]}, Canto {toRoman(selectedImage.canto)}, lines {selectedImage.lines}
                    </p>
                  </div>

                  {/* Quote */}
                  <blockquote className="text-foreground/90 italic text-sm lg:text-base leading-relaxed">
                    &ldquo;{selectedImage.quote}&rdquo;
                  </blockquote>

                  {/* Action Button */}
                  <Link
                    href={`/${selectedImage.cantica}/${selectedImage.canto}`}
                    className="flex items-center justify-center gap-2 w-full px-6 py-3 bg-brand text-primary-foreground hover:text-primary-foreground font-semibold rounded-sm hover:bg-brand/90 transition-colors shadow-sm"
                  >
                    <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
                    </svg>
                    <span>Read in context</span>
                  </Link>

                  {/* Artist credit */}
                  <p className="pt-4 border-t border-border text-sm text-muted-foreground">
                    Plate {selectedImage.imageNumber}. Engraving by Gustave Doré, 1857–1868, colorized for this site.
                  </p>
                </div>
              </div>

              {/* Close sits on the dark backdrop, where it shows at every size */}
              <button
                onClick={() => setSelectedImage(null)}
                aria-label="Close"
                className="absolute top-4 right-4 z-10 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors"
              >
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>

              {/* Navigation Arrows */}
              <button
                onClick={(e) => { e.stopPropagation(); navigateImage('prev'); }}
                aria-label="Previous illustration"
                className="absolute left-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors hidden md:flex"
              >
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); navigateImage('next'); }}
                aria-label="Next illustration"
                className="absolute right-4 top-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors hidden md:flex"
              >
                <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>

          </div>
        )}
      </main>
    </>
  );
}
