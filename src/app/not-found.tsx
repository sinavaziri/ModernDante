import type { Metadata } from 'next';
import Link from 'next/link';
import Navigation from '@/components/Navigation';
import { getAllCanticas } from '@/lib/canticas';

export const metadata: Metadata = {
  title: 'Page not found',
  description: 'This page could not be found. Begin the journey through the Divine Comedy.',
};

export default function NotFound() {
  const link = 'text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary';
  return (
    <>
      <Navigation />
      <main className="mx-auto min-h-[70vh] max-w-2xl px-4 py-24 text-center md:px-8">
        <h1 className="font-serif text-4xl text-foreground">Page not found</h1>
        <p className="mt-6 text-lg text-muted-foreground">This path leads nowhere. Begin the journey again.</p>
        <p className="mt-8"><Link href="/start" className={link}>Start here</Link></p>
        <div className="mt-6 flex flex-wrap justify-center gap-6">
          {getAllCanticas().map(cantica => (
            <Link key={cantica.name} href={`/${cantica.name}/1`} className={link}>{cantica.displayName}, Canto I</Link>
          ))}
        </div>
      </main>
    </>
  );
}
