import type { ComponentType, ReactNode } from "react";

type IconProps = { className?: string };

/**
 * The menu's icon set: 16 px line glyphs on a 16 px grid, 1.5 px stroke,
 * coloured by `currentColor` (the active row turns its icon cyan). Drawn once
 * here so the menu, the section tabs and the registry read the same shapes.
 */
function glyph(paths: ReactNode): ComponentType<IconProps> {
  return function Glyph({ className }: IconProps) {
    return (
      <svg
        width={16}
        height={16}
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
        aria-hidden="true"
        className={className}
      >
        {paths}
      </svg>
    );
  };
}

export const PerpetualsIcon = glyph(
  <>
    <path d="M2 11.5 6 7.5l3 3 5-6" />
    <path d="M10.5 4.5H14V8" />
  </>,
);
export const Hip3Icon = glyph(<path d="M2.5 4.5h11v3h-11zM2.5 9.5h11v3h-11z" />);
export const SpotIcon = glyph(
  <>
    <circle cx="8" cy="8" r="5.5" />
    <circle cx="8" cy="8" r="1.5" />
  </>,
);
export const Hip4Icon = glyph(
  <>
    <path d="M3 13V5.5M8 13V3M13 13V8.5" />
    <path d="M2 13h12" />
  </>,
);
export const ValidatorsIcon = glyph(<path d="M8 2.5 13 4.5v3.7c0 3-2.2 4.8-5 5.8-2.8-1-5-2.8-5-5.8V4.5z" />);
export const PortfolioMarginIcon = glyph(<path d="M8 2.5 14 5.5 8 8.5 2 5.5zM2 8.5l6 3 6-3M2 11.5l6 3 6-3" />);
export const PriorityFeesIcon = glyph(<path d="M9 2 4 9h4l-1 5 5-7H8z" />);
export const DatIcon = glyph(<path d="M2.5 13.5h11M3.5 13.5V6l4.5-3 4.5 3v7.5M6.5 13.5v-3h3v3" />);
export const BuilderCodesIcon = glyph(<path d="M5.5 4.5 2.5 8l3 3.5M10.5 4.5l3 3.5-3 3.5" />);
export const VaultsIcon = glyph(
  <>
    <path d="M2.5 3.5h11v9h-11z" />
    <circle cx="8" cy="8" r="2" />
    <path d="M4 12.5v1.5M12 12.5v1.5" />
  </>,
);
export const StablecoinsIcon = glyph(
  <>
    <circle cx="8" cy="8" r="5.5" />
    <path d="M9.8 6.2c-.4-.6-1-.9-1.8-.9-1 0-1.8.5-1.8 1.3 0 1.9 3.7 1 3.7 2.9 0 .8-.8 1.4-1.9 1.4-.9 0-1.6-.4-2-1M8 4.2v1.1M8 10.9V12" />
  </>,
);
export const TradersIcon = glyph(
  <>
    <circle cx="8" cy="5.5" r="2.5" />
    <path d="M3 13.5c.6-2.6 2.6-4 5-4s4.4 1.4 5 4" />
  </>,
);
export const ProjectsIcon = glyph(<path d="M3 3h4v4H3zM9 3h4v4H9zM3 9h4v4H3zM9 9h4v4H9z" />);

export const ExplorerIcon = glyph(
  <>
    <circle cx="7" cy="7" r="4.5" />
    <path d="M10.5 10.5 14 14" />
  </>,
);
export const LearnIcon = glyph(<path d="M2 6 8 3l6 3-6 3zM4.5 7.5V11c1.2 1.2 5.8 1.2 7 0V7.5" />);
export const TrackerIcon = glyph(<path d="M2.5 5.5h11v7h-11zM4 5.5 5 3.5h6l1 2M10.5 9h1" />);
export const AlertsIcon = glyph(<path d="M4 11V7.5a4 4 0 0 1 8 0V11l1 1.5H3zM6.8 14h2.4" />);
