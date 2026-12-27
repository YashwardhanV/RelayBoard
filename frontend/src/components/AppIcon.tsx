import type { ReactNode } from 'react';

type IconName = 'board' | 'pulse' | 'conflict' | 'wifi' | 'plus' | 'refresh' | 'cloud' | 'edit' | 'trash' | 'arrow';

const paths: Record<IconName, ReactNode> = {
  board: <><rect x="3" y="4" width="7" height="16" rx="2"/><rect x="14" y="4" width="7" height="10" rx="2"/></>,
  pulse: <path d="M3 12h4l2.2-5 4 10 2.2-5H21"/>,
  conflict: <><path d="M12 3 2.8 20h18.4L12 3Z"/><path d="M12 9v4"/><path d="M12 17h.01"/></>,
  wifi: <><path d="M4.9 9.9a10 10 0 0 1 14.2 0"/><path d="M7.8 12.8a6 6 0 0 1 8.4 0"/><path d="M10.7 15.7a2 2 0 0 1 2.6 0"/></>,
  plus: <><path d="M12 5v14"/><path d="M5 12h14"/></>,
  refresh: <><path d="M20 7v5h-5"/><path d="M4 17v-5h5"/><path d="M6.1 8a7 7 0 0 1 11.4-1L20 12"/><path d="m4 12 2.5 5a7 7 0 0 0 11.4-1"/></>,
  cloud: <path d="M17.5 19H6a4 4 0 0 1-.4-8 7 7 0 0 1 13.3-1.7A5 5 0 0 1 17.5 19Z"/>,
  edit: <><path d="m14 4 6 6"/><path d="M17 3 5 15l-1 5 5-1L21 7a2.8 2.8 0 0 0-4-4Z"/></>,
  trash: <><path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="m6 7 1 14h10l1-14"/></>,
  arrow: <><path d="M5 12h14"/><path d="m14 7 5 5-5 5"/></>
};

export function AppIcon({ name, size = 18 }: { name: IconName; size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}
