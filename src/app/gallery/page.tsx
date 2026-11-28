import type { Metadata } from 'next';
import GalleryClient from '@/components/GalleryClient';
import { getAllPlates, getPlateImage } from '@/lib/image-mappings';

export const metadata: Metadata = {
  title: 'Illustrations',
  description: "Gustave Doré's 135 engravings for the Divine Comedy, made between 1857 and 1868, shown here in color.",
};

export default function GalleryPage() {
  const plates = getAllPlates().map(plate => ({ ...plate, picture: getPlateImage(plate.imageNumber) }));
  return <GalleryClient plates={plates} />;
}
