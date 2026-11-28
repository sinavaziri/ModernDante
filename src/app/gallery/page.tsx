import type { Metadata } from 'next';
import GalleryClient from '@/components/GalleryClient';

export const metadata: Metadata = {
  title: 'Illustrations | The Divine Comedy',
  description: "Gustave Doré's 135 engravings for the Divine Comedy, made between 1857 and 1868, shown here in color.",
};

export default function GalleryPage() {
  return <GalleryClient />;
}
