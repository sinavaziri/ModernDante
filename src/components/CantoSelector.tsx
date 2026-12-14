'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { getAllCanticas, getCanticaInfo, getNextCanto, getPreviousCanto, toRoman, type Cantica } from '@/lib/canticas';
import type { CantoListItem } from '@/lib/cantos';
import { getCantoProgress, getCanticaStats, useJourneyProgress } from '@/lib/journey-progress';

interface CantoSelectorProps {
  currentCantica: Cantica;
  currentCanto: number;
  cantos: CantoListItem[];
}

/** "Canto II", or "Purgatorio I" when the link crosses into another cantica */
function cantoLabel(from: Cantica, to: { cantica: Cantica; number: number }): string {
  const name = to.cantica === from ? 'Canto' : getCanticaInfo(to.cantica)?.displayName;
  return `${name} ${toRoman(to.number)}`;
}

const STEP_LINK =
  'inline-flex h-10 items-center gap-1 rounded-sm border border-border bg-background px-2 sm:px-3 text-sm text-foreground hover:border-primary/50 hover:text-primary transition-colors';

function CantoSelect({ id, value, onNavigate, children }: {
  id: string;
  value: string | number;
  onNavigate: (value: string) => void;
  children: React.ReactNode;
}) {
  const [selected, setSelected] = useState(String(value));
  const keyboard = useRef(false);
  const pending = useRef<string | null>(null);
  const commit = () => {
    const next = pending.current;
    pending.current = null;
    keyboard.current = false;
    if (next !== null && next !== String(value)) onNavigate(next);
  };

  return (
    <select
      id={id}
      value={selected}
      onPointerDown={() => { keyboard.current = false; }}
      onKeyDown={e => {
        if (e.key === 'Escape') {
          pending.current = null;
          keyboard.current = false;
          setSelected(String(value));
        } else if (e.key !== 'Tab') {
          // Native selects can change on each arrow press without opening their menu.
          keyboard.current = true;
        }
      }}
      onKeyUp={e => { if (e.key === 'Enter') commit(); }}
      onBlur={commit}
      onChange={e => {
        const next = e.currentTarget.value;
        setSelected(next);
        if (keyboard.current) pending.current = next;
        else {
          pending.current = null;
          if (next !== String(value)) onNavigate(next);
        }
      }}
      className="w-full h-10 appearance-none px-3 py-2 pr-8 bg-background border border-border rounded-sm text-sm font-medium text-foreground focus:outline-none focus:ring-1 focus:ring-primary focus:border-primary transition-colors cursor-pointer"
    >
      {children}
    </select>
  );
}
export default function CantoSelector({ currentCantica, currentCanto, cantos }: CantoSelectorProps) {
  const router = useRouter();
  const canticas = getAllCanticas();
  const journey = useJourneyProgress();
  const previous = getPreviousCanto(currentCantica, currentCanto);
  const next = getNextCanto(currentCantica, currentCanto);

  return (
    <div className="bg-muted/30 border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex items-center gap-2 sm:gap-4">

          {/* Controls Group */}
          <div className="flex flex-1 min-w-0 gap-2 sm:gap-4">
            {/* Cantica Selector */}
            <div className="flex-1 min-w-0 sm:flex-initial sm:min-w-[140px]">
              <label htmlFor="cantica-select" className="sr-only">
                Select Cantica
              </label>
              <div className="relative">
                <CantoSelect
                  key={currentCantica}
                  id="cantica-select"
                  value={currentCantica}
                  onNavigate={value => {
                    const target = getCanticaStats(journey, value as Cantica);
                    const hasActivity = target.completed > 0 || target.isTargetInProgress;
                    router.push(
                      hasActivity
                        ? `/${value}/${target.targetCanto}${target.isTargetInProgress ? '?resume=1' : ''}`
                        : `/${value}/1`
                    );
                  }}
                >
                  {canticas.map((c) => {
                    const stats = getCanticaStats(journey, c.name);
                    return (
                      <option key={c.name} value={c.name}>
                        {stats.completed > 0 ? `${c.displayName} (${stats.completed}/${stats.total})` : c.displayName}
                      </option>
                    );
                  })}
                </CantoSelect>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-muted-foreground">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Canto Selector */}
            <div className="flex-1 min-w-0 sm:flex-initial sm:min-w-[140px]">
              <label htmlFor="canto-select" className="sr-only">
                Select Canto
              </label>
              <div className="relative">
                <CantoSelect
                  key={`${currentCantica}/${currentCanto}`}
                  id="canto-select"
                  value={currentCanto}
                  onNavigate={value => router.push(`/${currentCantica}/${value}`)}
                >
                  {cantos.map((canto) => {
                    const status = getCantoProgress(journey, currentCantica, canto.number)?.status;
                    const prefix = status === 'completed' ? '✓ ' : status === 'in_progress' ? '· ' : '';
                    return (
                      <option key={canto.number} value={canto.number}>
                        {prefix}{canto.title}
                      </option>
                    );
                  })}
                </CantoSelect>
                <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-2 text-muted-foreground">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 9l-7 7-7-7" />
                  </svg>
                </div>
              </div>
            </div>
          </div>

          {/* Previous and next canto. Phones show only the chevrons. */}
          <nav aria-label="Previous and next canto" className="flex shrink-0 items-center gap-2">
            {previous && (
              <Link
                href={`/${previous.cantica}/${previous.number}`}
                aria-label={`Previous: ${cantoLabel(currentCantica, previous)}`}
                className={STEP_LINK}
              >
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 19l-7-7 7-7" />
                </svg>
                <span className="hidden sm:inline">{cantoLabel(currentCantica, previous)}</span>
              </Link>
            )}
            {next && (
              <Link
                href={`/${next.cantica}/${next.number}`}
                aria-label={`Next: ${cantoLabel(currentCantica, next)}`}
                className={STEP_LINK}
              >
                <span className="hidden sm:inline">{cantoLabel(currentCantica, next)}</span>
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            )}
          </nav>
        </div>
      </div>
    </div>
  );
}
