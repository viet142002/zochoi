export function FlagIcon({ wrong }: { wrong?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
      <path d="M6 3h2v1.5l11 4.5-11 4.5V21H6z" />
      {wrong && <path d="M3 3l18 18M21 3L3 21" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" />}
    </svg>
  );
}

export function MineIcon() {
  return (
    <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor" aria-hidden="true">
      <circle cx="12" cy="12" r="6" />
      <path d="M12 2v20M2 12h20M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="2" stroke-linecap="round" />
    </svg>
  );
}
