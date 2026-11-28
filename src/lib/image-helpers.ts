export interface ImageData {
  imageNumber: number;
  filename: string;
  title: string;
  quote: string;
  lines: string;
}

/** A plate, with the canto it illustrates */
export interface PlateData extends ImageData {
  cantica: string;
  canto: number;
}

export interface PlateImage {
  /** The plate at its full size, for the full-screen view */
  src: string;
  /** The full size and a smaller copy, for the browser to choose from */
  srcSet: string;
  /** The smaller copy by itself */
  small: string;
  width: number;
  height: number;
}

export interface CarouselSlide {
  imageNumber: number;
  title: string;
  /** Display name, e.g. "Inferno" */
  canticaName: string;
  canto: number;
  href: string;
  src: string;
  srcSet: string;
}

const MINOR_WORDS = new Set(['a', 'an', 'and', 'of', 'the', 'to', 'in', 'on']);

/** Plate titles are stored in capitals: "THE WAY TO THE UPPER WORLD" becomes "The Way to the Upper World" */
export function titleCase(title: string): string {
  return title
    .toLowerCase()
    .split(/(\s+|—)/)
    .map((word, i, parts) => {
      const startsPart = i === 0 || parts[i - 1] === '—';
      return !startsPart && MINOR_WORDS.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join('');
}
