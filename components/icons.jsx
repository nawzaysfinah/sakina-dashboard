const PATHS = {
  sleep:   ['M20 14.5A8.5 8.5 0 1 1 9.5 4 7 7 0 0 0 20 14.5z'],
  nursing: ['M12 3c4 5 6.5 8 6.5 11.5a6.5 6.5 0 0 1-13 0C5.5 11 8 8 12 3z', 'M9 15.5a3.2 3.2 0 0 0 6 0'],
  bottle:  ['M10.5 5.5c0-1 .3-2.5 1.5-2.5s1.5 1.5 1.5 2.5', 'M8.5 5.5h7V8h-7z', 'M9 8l-1 3v8a2 2 0 0 0 2 2h4a2 2 0 0 0 2-2v-8l-1-3', 'M12.5 13H16M12.5 16.5H16'],
  nappy:   ['M3 6h18v3a9 9 0 0 1-18 0z', 'M3 10c3 0 5.5 2.5 6 7.5M21 10c-3 0-5.5 2.5-6 7.5'],
  // Baby on its front, head up, on a play mat.
  tummy:   ['M10 10.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0z', 'M9 13.5l2 1.5h8a2.5 2.5 0 0 1 0 5H8.5', 'M6.5 14v6', 'M2 21.5h20'],
  wake:    ['M12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8z', 'M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4'],
  pump:    ['M3 5l7 3.5v3L3 15z', 'M10 8.5h5v5', 'M12 13.5h6v5a2.5 2.5 0 0 1-2.5 2.5h-1a2.5 2.5 0 0 1-2.5-2.5z'],
  home:    ['M4 11l8-7 8 7', 'M6 9.5V20h12V9.5'],
  reports: ['M5 20v-7M12 20V5M19 20v-10'],
  back:    ['M15 5l-7 7 7 7'],
  forward: ['M9 5l7 7-7 7'],
  close:   ['M6 6l12 12M18 6L6 18'],
};

export default function Icon({ name, className = 'h-6 w-6', strokeWidth = 1.8, style }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={className} style={style}
      fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      {PATHS[name].map(d => <path key={d} d={d} />)}
    </svg>
  );
}
