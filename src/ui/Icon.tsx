export type IconName = 'play' | 'records' | 'settings' | 'back' | 'pause' | 'close' | 'check' | 'help';

const paths: Record<IconName, string> = {
  play: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z',
  records: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 5M17 6h3a3 3 0 0 1-3 5M12 14v4M8 20h8',
  settings: 'M4 8h9M17 8h3M13 6v4h4V6zM4 16h3M11 16h9M7 14v4h4v-4z',
  back: 'M15 5l-7 7 7 7',
  pause: 'M9 5v14M15 5v14',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M5 12l5 5 9-10',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 16.5v.5',
};

export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      class="icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor"
      stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
