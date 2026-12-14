'use client';

import Link from 'next/link';
import { toRoman, type Cantica } from '@/lib/canticas';
import { getInfernoLevelsForCanto } from '@/lib/inferno-map';
import {
  formatCantoRef,
  getCantoProgress,
  getJourneyStats,
  getResumeTarget,
  resumeHref,
  useJourneyProgress,
} from '@/lib/journey-progress';
import { getRealmLevelsForCanto } from '@/lib/realm-maps';

const UNREAD_CANTO_LINK =
  'rounded-sm px-1.5 py-0.5 tabular-nums text-primary underline decoration-primary/30 underline-offset-2 hover:bg-muted hover:decoration-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const COMPLETED_CANTO_LINK =
  'inline-flex items-center gap-0.5 rounded-sm bg-primary/10 px-1.5 py-0.5 tabular-nums font-medium text-primary no-underline hover:bg-primary/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const CURRENT_CANTO_LINK =
  'inline-flex items-center rounded-sm bg-brand px-1.5 py-0.5 tabular-nums font-medium text-primary-foreground no-underline hover:bg-brand/90 hover:text-primary-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

/**
 * Journey progress bar shown at the top of the Map of the Journey for returning readers,
 * with quick links to jump to their current level on the map or resume reading.
 */
export function MapProgressSummary() {
  const journey = useJourneyProgress();
  const resume = getResumeTarget(journey);
  if (!resume) return null;

  const stats = getJourneyStats(journey);
  const levels =
    resume.cantica === 'inferno'
      ? getInfernoLevelsForCanto(resume.canto)
      : getRealmLevelsForCanto(resume.cantica, resume.canto);
  const mapPath = resume.cantica === 'inferno' ? '/map' : `/map/${resume.cantica}`;
  const locateHref = levels[0] ? `${mapPath}#${levels[0].id}` : mapPath;

  return (
    <div className="mx-auto mt-6 max-w-xl rounded-sm border border-border bg-card px-5 py-3.5 text-left font-sans text-sm shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-foreground">
          {resume.isJourneyComplete ? (
            'Journey complete'
          ) : (
            <>
              Currently at{' '}
              <span className="font-serif text-base text-foreground">
                {formatCantoRef(resume.cantica, resume.canto)}
              </span>
            </>
          )}
        </span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {stats.completed} of {stats.total} cantos read
        </span>
      </div>

      <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-border">
        <div
          className="h-full rounded-full bg-primary transition-all duration-300"
          style={{ width: `${Math.max(stats.percent, stats.completed > 0 ? 2 : 0)}%` }}
        />
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
        <Link href={resumeHref(resume)} className="text-primary hover:underline underline-offset-4">
          {resume.isJourneyComplete ? 'Revisit final canto' : 'Continue reading'}
        </Link>
        {levels[0] && (
          <Link href={locateHref} className="text-muted-foreground hover:text-foreground hover:underline underline-offset-4">
            Jump to {levels[0].name}
          </Link>
        )}
      </div>
    </div>
  );
}

/** Canto links on the map, styled to distinguish read, current, and unread cantos */
export function MapCantoLinks({ realm, name, cantos }: { realm: Cantica; name: string; cantos: number[] }) {
  const journey = useJourneyProgress();
  const resume = getResumeTarget(journey);

  return (
    <span className="inline-flex flex-wrap items-center gap-0.5">
      {cantos.map((canto) => {
        const isCurrent = !!resume && !resume.isJourneyComplete && resume.cantica === realm && resume.canto === canto;
        const status = getCantoProgress(journey, realm, canto)?.status;
        const isCompleted = status === 'completed';

        const href = isCurrent ? resumeHref(resume) : `/${realm}/${canto}`;
        const label = isCurrent
          ? `${name}, Canto ${canto} (current)`
          : isCompleted
            ? `${name}, Canto ${canto} (read)`
            : `${name}, Canto ${canto}`;

        return (
          <Link
            key={canto}
            href={href}
            aria-label={label}
            title={isCurrent ? 'Your current canto' : isCompleted ? 'Read' : undefined}
            className={isCurrent ? CURRENT_CANTO_LINK : isCompleted ? COMPLETED_CANTO_LINK : UNREAD_CANTO_LINK}
          >
            {toRoman(canto)}
            {isCompleted && !isCurrent && (
              <span aria-hidden="true" className="text-[10px] leading-none">
                ✓
              </span>
            )}
          </Link>
        );
      })}
    </span>
  );
}

/** "You are here" pill or completed checkmark next to a level's heading on the map */
export function MapLevelBadge({ realm, cantos }: { realm: Cantica; cantos: number[] }) {
  const journey = useJourneyProgress();
  const resume = getResumeTarget(journey);

  const isHere = !!resume && !resume.isJourneyComplete && resume.cantica === realm && cantos.includes(resume.canto);
  if (isHere) {
    return (
      <span className="inline-flex shrink-0 items-center rounded-full bg-brand px-2 py-0.5 font-sans text-[11px] font-medium tracking-wide text-primary-foreground">
        You are here
      </span>
    );
  }

  const allCompleted =
    cantos.length > 0 && cantos.every((canto) => getCantoProgress(journey, realm, canto)?.status === 'completed');
  if (allCompleted) {
    return (
      <span
        className="inline-flex shrink-0 items-center font-sans text-xs font-medium text-primary"
        aria-label="Level completed"
        title="All cantos in this level read"
      >
        ✓
      </span>
    );
  }

  return null;
}
