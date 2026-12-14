'use client';

import Link from 'next/link';
import GateButton from '@/components/GateButton';
import type { CanticaInfo } from '@/lib/canticas';
import {
  formatCantoRef,
  getCanticaStats,
  getJourneyStats,
  getResumeTarget,
  resumeHref,
  useJourneyProgress,
} from '@/lib/journey-progress';

/**
 * The home page's gate: "Enter here" for first-time readers, and a direct
 * resume point with journey progress for returning readers.
 */
export function HomeJourneyGate() {
  const journey = useJourneyProgress();
  const resume = getResumeTarget(journey);

  if (!resume) {
    return <GateButton href="/start">Enter here</GateButton>;
  }

  const stats = getJourneyStats(journey);
  const href = resumeHref(resume);
  const cantoRef = formatCantoRef(resume.cantica, resume.canto);

  let detail: string;
  if (resume.isJourneyComplete) {
    detail = 'All 100 cantos read';
  } else if (resume.isNextAfterCompleted) {
    detail = `Up next: ${cantoRef}`;
  } else if (resume.line > 1) {
    detail = `${cantoRef} · Line ${resume.line}`;
  } else {
    detail = cantoRef;
  }

  return (
    <div className="flex flex-col items-center">
      <GateButton href={href}>
        {resume.isJourneyComplete ? 'Revisit the journey' : 'Continue reading'}
      </GateButton>

      <p className="mt-2 font-sans text-sm text-muted-foreground">
        {detail}
      </p>

      <div className="mt-4 w-56 space-y-2">
        <div
          className="h-1 w-full overflow-hidden rounded-full bg-border"
          role="progressbar"
          aria-label="Divine Comedy reading progress"
          aria-valuenow={stats.completed}
          aria-valuemin={0}
          aria-valuemax={stats.total}
        >
          <div
            className="h-full rounded-full bg-primary transition-all duration-300"
            style={{ width: `${Math.max(stats.percent, stats.completed > 0 ? 2 : 0)}%` }}
          />
        </div>
        <div className="flex items-center justify-between font-sans text-xs text-muted-foreground tabular-nums">
          <span>{stats.completed} of {stats.total} cantos</span>
          <span className="flex items-center gap-2.5">
            <Link href="/map" className="text-primary hover:underline underline-offset-4">
              Map
            </Link>
            <span aria-hidden="true">&middot;</span>
            <Link href="/start" className="text-muted-foreground hover:text-foreground hover:underline underline-offset-4">
              Start here
            </Link>
          </span>
        </div>
      </div>
    </div>
  );
}

export interface HomeCanticaItem {
  cantica: CanticaInfo;
  description: string;
  plate: {
    src: string;
    srcSet: string;
  };
}

export function HomeCanticaGrid({ items }: { items: HomeCanticaItem[] }) {
  const journey = useJourneyProgress();

  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-12 md:gap-8">
      {items.map(({ cantica, description, plate }) => {
        const stats = getCanticaStats(journey, cantica.name);
        const hasActivity = stats.completed > 0 || stats.isTargetInProgress;
        const href = hasActivity
          ? `/${cantica.name}/${stats.targetCanto}${stats.isTargetInProgress ? '?resume=1' : ''}`
          : `/${cantica.name}/1`;
        const percent = Math.round((stats.completed / stats.total) * 100);
        const cta =
          stats.completed === stats.total
            ? `Revisit ${cantica.displayName}`
            : hasActivity
              ? `Continue ${cantica.displayName}`
              : `Read ${cantica.displayName}`;

        return (
          <Link key={cantica.name} href={href} className="group block">
            <div className="aspect-[4/5] overflow-hidden rounded-sm border border-border/40 bg-muted shadow-sm">
              <img
                src={plate.src}
                width={640}
                height={800}
                srcSet={plate.srcSet}
                sizes="(min-width: 768px) 33vw, 100vw"
                alt=""
                loading="lazy"
                className="h-full w-full object-cover"
              />
            </div>
            <h2 className="mt-5 text-3xl font-bold text-foreground group-hover:text-primary transition-colors">
              {cantica.displayName}
            </h2>
            <p className="mt-2 text-muted-foreground leading-relaxed">
              {description}
            </p>
            {hasActivity && (
              <div className="mt-3 h-1 w-full overflow-hidden rounded-full bg-border">
                <div
                  className="h-full rounded-full bg-primary transition-all duration-300"
                  style={{ width: `${Math.max(percent, stats.completed > 0 ? 3 : 0)}%` }}
                />
              </div>
            )}
            <div className="mt-3 flex items-baseline justify-between gap-4 text-sm font-sans">
              <span className="text-muted-foreground tabular-nums">
                {stats.completed > 0 ? `${stats.completed} of ${stats.total} cantos` : `${stats.total} cantos`}
              </span>
              <span className="text-primary group-hover:underline underline-offset-4">{cta}</span>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
