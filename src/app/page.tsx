import Navigation from '@/components/Navigation';
import HeroCarousel from '@/components/HeroCarousel';
import { HomeCanticaGrid, HomeJourneyGate, type HomeCanticaItem } from '@/components/HomeJourney';
import { getAllCanticas } from '@/lib/canticas';
import { getCanticaPlate, getCarouselSlides } from '@/lib/image-mappings';

const DESCRIPTIONS = {
  inferno: 'Descend through the nine circles of Hell.',
  purgatorio: 'Ascend the mountain of purification.',
  paradiso: 'Rise through the celestial spheres.',
} as const;

export default function HomePage() {
  const canticaItems: HomeCanticaItem[] = getAllCanticas().map((cantica) => {
    const plate = getCanticaPlate(cantica.name);
    return {
      cantica,
      description: DESCRIPTIONS[cantica.name],
      plate: { src: plate.src, srcSet: plate.srcSet },
    };
  });

  return (
    <>
      <Navigation />
      <main className="min-h-screen bg-background">
        {/* Hero Section */}
        <div className="relative overflow-hidden pt-10 pb-16 md:pt-12 md:pb-20 lg:pt-12 lg:pb-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-8 items-center min-h-[70vh]">
              {/* Left side - Text content */}
              <div className="space-y-8 text-center animate-fade-in order-2 lg:order-1">
                <h1 className="text-5xl md:text-6xl lg:text-[4.25rem] xl:text-[5.5rem] font-bold text-title leading-[1.05] tracking-tight">
                  The Divine<br/>Comedy
                </h1>

                <p className="text-2xl md:text-3xl xl:text-4xl text-muted-foreground font-serif italic">
                  by Dante Alighieri
                </p>

                {/* Title, author and gate share one centre line, like a title page */}
                <div className="flex justify-center pt-2">
                  <HomeJourneyGate />
                </div>
              </div>

              {/* Right side - Illustrations */}
              <div className="relative order-1 lg:order-2 flex justify-center">
                <HeroCarousel slides={getCarouselSlides()} />
              </div>
            </div>
          </div>
        </div>

        {/* Canticas: each plate at full strength, with its text on the page below */}
        <div id="canticas" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 border-t border-border">
          <HomeCanticaGrid items={canticaItems} />
        </div>
      </main>
    </>
  );
}
