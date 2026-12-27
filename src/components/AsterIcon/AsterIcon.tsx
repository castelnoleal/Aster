import React from 'react';
import Svg, {Path} from 'react-native-svg';

/** Aster's thin outline icons, drawn on a 24 by 24 grid. */
const PATHS = {
  chat: 'M5 3h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM16 3h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM5 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2zM16 14h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2z',
  projects: 'M3 6h18M3 12h14M3 18h10',
  familiars: 'M3 5q5-2 9 1 4-3 9-1v14q-5-2-9 1-4-3-9-1zM12 6v14',
  connections: 'M8 3v5m8-5v5M6 8h12v3a6 6 0 0 1-12 0zm6 9v5',
  settings:
    'M3 6h9m4 0h5M3 18h4m4 0h10M3 12h13m4 0h1M12 6a2 2 0 1 0 4 0a2 2 0 1 0-4 0M7 18a2 2 0 1 0 4 0a2 2 0 1 0-4 0M16 12a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
  menu: 'M4 7h16M4 12h16M4 17h11',
  close: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  folder: 'M3 6a1 1 0 0 1 1-1h5l2 3h9v11H3z',
  star: 'M12 2c1 6 4 9 10 10-6 1-9 4-10 10-1-6-4-9-10-10 6-1 9-4 10-10z',
  send: 'M3 10l18-7-6 18-4-7-8-4zm8 4l10-11',
  edit: 'M4 16L16 4l4 4L8 20l-5 1z',
  mic: 'M12 2a3 3 0 0 1 3 3v7a3 3 0 0 1-6 0V5a3 3 0 0 1 3-3zM5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8',
  listen: 'M4 9h4l5-4v14l-5-4H4zM16 8q5 4 0 8m3-11q8 7 0 14',
  quiet: 'M4 9h4l5-4v14l-5-4H4zM17 9.5l5 5M22 9.5l-5 5',
  stop: 'M8 6h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z',
  archive: 'M3 4h18v4H3zM5 8v12h14V8m-10 5h6',
  attach:
    'M20 11l-8.5 8.5a5 5 0 0 1-7-7L13 4a3.4 3.4 0 0 1 4.8 4.8l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4L14.5 7.3',
  file: 'M6 2h8l5 5v15H6zM14 2v5h5M9 13h7M9 17h5',
  photo:
    'M4 4h16v16H4zM4 16l5-5 5 5 2-2 4 4M14 8.5a1 1 0 1 0 2 0a1 1 0 1 0-2 0',
  camera: 'M3 7h4l2-3h6l2 3h4v13H3zM8.5 13a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0',
  more: 'M4.5 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0M11 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0M17.5 12a1 1 0 1 0 2 0a1 1 0 1 0-2 0',
  back: 'M15 5l-7 7 7 7',
  forward: 'M9 5l7 7-7 7',
  down: 'M5 9l7 7 7-7',
  bell: 'M6 10a6 6 0 0 1 12 0v5l2 3H4l2-3zM10 21h4',
  update:
    'M4 12a8 8 0 0 1 14-5l2 2M20 4v5h-5M20 12a8 8 0 0 1-14 5l-2-2M4 20v-5h5',
  heart:
    'M12 20C5 15 3 12 3 8.5a4.5 4.5 0 0 1 9-1.5 4.5 4.5 0 0 1 9 1.5C21 12 19 15 12 20z',
  info: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0M12 11v6M12 7.5v.1',
  chart: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  think:
    'M9 18h6M10 21h4M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z',
  talk: 'M4 10v4M8 6v12M12 3v18M16 7v10M20 10v4',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  sun: 'M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19',
  search: 'M4 11a7 7 0 1 0 14 0a7 7 0 1 0-14 0M16 16l5 5',
  key: 'M3 15a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0-9 0M10.7 11.8L20 3m-4 4l3 3',
  share: 'M12 15V3m-4 4l4-4 4 4M5 12v9h14v-9',
  trash: 'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6',
  chip: 'M6 6h12v12H6zM10 10h4v4h-4zM9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4M18 9h4m-4 6h4',
} as const;

export type AsterIconName = keyof typeof PATHS;

export const AsterIcon: React.FC<{
  name: AsterIconName;
  color: string;
  size?: number;
  weight?: number;
}> = ({name, color, size = 18, weight = 1.6}) => (
  <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <Path
      d={PATHS[name]}
      stroke={color}
      strokeWidth={weight}
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </Svg>
);
