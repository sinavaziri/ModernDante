import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getImagesForCanto, getPlateImage, titleCase } from '@/lib/image-mappings';
import { SITE_URL } from '@/lib/site';
import { getAllCanticas, getCanticaInfo, type Cantica } from '@/lib/canticas';
import { getCanto, getCantoList } from '@/lib/cantos';
import { getCantoNotes } from '@/lib/annotations';
import { getCantoSummary } from '@/lib/summaries';
import { getNarrationEffects } from '@/lib/narration-effects';
import Navigation from '@/components/Navigation';
import CantoSelector from '@/components/CantoSelector';
import CantoDisplay from '@/components/CantoDisplayWithAudio';

interface PageProps {
  params: Promise<{
    cantica: string;
    canto: string;
  }>;
}

// Generate static params for all cantos
export async function generateStaticParams() {
  const canticas = getAllCanticas();
  const params: { cantica: string; canto: string }[] = [];

  canticas.forEach((canticaInfo) => {
    getCantoList(canticaInfo.name).forEach((canto) => {
      params.push({
        cantica: canticaInfo.name,
        canto: canto.number.toString(),
      });
    });
  });

  return params;
}

export default async function CantoPage({ params }: PageProps) {
  const { cantica: canticaParam, canto: cantoParam } = await params;
  const cantica = canticaParam as Cantica;
  const cantoNumber = parseInt(cantoParam);

  // Validate cantica
  const canticaInfo = getCanticaInfo(cantica);
  if (!canticaInfo) {
    notFound();
  }

  // Get canto data
  const canto = getCanto(cantica, cantoNumber);
  if (!canto) {
    notFound();
  }

  const images = getImagesForCanto(cantica, cantoNumber);
  const notes = getCantoNotes(cantica, cantoNumber);
  const numbers = new Set([...images.map(image => image.imageNumber), ...Object.values(notes?.plates ?? {}).map(plate => plate.image.imageNumber)]);
  const pictures = Object.fromEntries([...numbers].map(number => [number, getPlateImage(number)]));

  return (
    <>
      <Navigation cantica={cantica} />
      <CantoSelector currentCantica={cantica} currentCanto={cantoNumber} cantos={getCantoList(cantica)} />
      {/* Keyed so moving between cantos starts from a fresh page, with nothing left playing */}
      <CantoDisplay key={`${cantica}/${cantoNumber}`} canto={canto} images={images} pictures={pictures} canticaName={canticaInfo.displayName} cantica={cantica} notes={notes} summary={getCantoSummary(cantica, cantoNumber)} effects={getNarrationEffects(cantica, cantoNumber)} />
    </>
  );
}

// Generate metadata for each page
export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { cantica: canticaParam, canto: cantoParam } = await params;
  const cantica = canticaParam as Cantica;
  const cantoNumber = parseInt(cantoParam);

  const canticaInfo = getCanticaInfo(cantica);
  const canto = getCanto(cantica, cantoNumber);

  if (!canto || !canticaInfo) {
    return { title: 'Not Found' };
  }

  const title = `${canticaInfo.displayName} - ${canto.title}`;
  const description = canto.subtitle || `Read ${canticaInfo.displayName} ${canto.title} with modern English translation`;
  const firstPlate = getImagesForCanto(cantica, cantoNumber)[0];
  const picture = getPlateImage(firstPlate?.imageNumber ?? 1);
  const images = [{ url: picture.src, width: picture.width, height: picture.height, alt: firstPlate ? titleCase(firstPlate.title) : 'Dante in the dark wood' }];
  const canonical = `${SITE_URL}/${cantica}/${cantoNumber}`;

  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical, siteName: 'The Divine Comedy', type: 'website', images },
    twitter: { card: 'summary_large_image', title, description, images },
  };
}
