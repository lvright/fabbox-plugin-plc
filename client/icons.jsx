import React from 'react'

const PATHS = {
  play: ['M8 5v14l11-7z'],
  pause: ['M8 5v14', 'M16 5v14'],
  step: ['M5 5v14l9-7z', 'M18 5v14'],
  reset: ['M3 12a9 9 0 1 0 3-6.7', 'M3 4v5h5'],
  activity: ['M3 12h4l2.5-7 5 14 2.5-7H21'],
  table: ['M3 4h18v16H3z', 'M3 10h18', 'M9 10v10'],
  info: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 11v5', 'M12 8h.01'],
  code: ['M8 8l-4 4 4 4', 'M16 8l4 4-4 4', 'M13 5l-2 14'],
  cpu: ['M6 6h12v12H6z', 'M9 9h6v6H9z', 'M9 2v4', 'M15 2v4', 'M9 18v4', 'M15 18v4', 'M2 9h4', 'M18 9h4', 'M2 15h4', 'M18 15h4'],
  clock: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 7v5l3 2'],
  alert: ['M10.3 3.7 2.4 18a2 2 0 0 0 1.8 3h15.6a2 2 0 0 0 1.8-3L13.7 3.7a2 2 0 0 0-3.4 0z', 'M12 9v4', 'M12 17h.01'],
  check: ['M20 6 9 17l-5-5'],
  x: ['M18 6 6 18', 'M6 6l12 12'],
  timer: ['M10 2h4', 'M12 14l3-3', 'M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16z'],
  hash: ['M4 9h16', 'M4 15h16', 'M10 3 8 21', 'M16 3l-2 18'],
  gauge: ['M20.5 15a9 9 0 1 0-17 0', 'M12 12l4-3'],
  layers: ['M12 3 2 8l10 5 10-5-10-5z', 'M2 13l10 5 10-5', 'M2 18l10 5 10-5'],
  chevron: ['M6 9l6 6 6-6'],
  bolt: ['M13 2 4 14h7l-1 8 9-12h-7l1-8z'],
  chip: ['M9 3h6', 'M9 21h6', 'M3 9v6', 'M21 9v6', 'M6 6h12v12H6z'],
  file: ['M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z', 'M14 2v6h6'],
  search: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.3-4.3'],
  target: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z', 'M12 12h.01'],
}

export function Icon({ name, size = 14, strokeWidth = 1.8, className = '', fill = 'none' }) {
  const paths = PATHS[name] || PATHS.info
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={fill}
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths.map((d, index) => <path key={index} d={d} />)}
    </svg>
  )
}
