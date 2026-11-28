import type { MetadataRoute } from 'next';
import { getAllCanticas } from '@/lib/canticas';
import { getCantoList } from '@/lib/cantos';
import { SITE_URL } from '@/lib/site';

export const dynamic = 'force-static';

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ['/', '/start', '/gallery', '/map', '/map/purgatorio', '/map/paradiso'];
  const cantos = getAllCanticas().flatMap(cantica =>
    getCantoList(cantica.name).map(canto => `/${cantica.name}/${canto.number}`)
  );
  return [...pages, ...cantos].map(path => ({ url: `${SITE_URL}${path}` }));
}
