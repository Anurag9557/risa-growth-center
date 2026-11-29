type P = { className?: string };
const base = (d: React.ReactNode, className = "w-4 h-4") => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">{d}</svg>
);
export const IconDashboard = ({ className }: P) => base(<><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></>, className);
export const IconMegaphone = ({ className }: P) => base(<><path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1Z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /><path d="M18.5 5.5a9 9 0 0 1 0 13" /></>, className);
export const IconCheck = ({ className }: P) => base(<><rect x="3" y="4" width="18" height="17" rx="2" /><path d="m8 12 3 3 5-6" /></>, className);
export const IconTarget = ({ className }: P) => base(<><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.2" /></>, className);
export const IconSliders = ({ className }: P) => base(<><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></>, className);
export const IconSpark = ({ className }: P) => base(<><path d="M12 3v3M12 18v3M3 12h3M18 12h3" /><path d="M12 8l1.5 2.5L16 12l-2.5 1.5L12 16l-1.5-2.5L8 12l2.5-1.5Z" /></>, className);
export const IconSend = ({ className }: P) => base(<><path d="M5 12h13" /><path d="m12 5 7 7-7 7" /></>, className);
export const IconCalendar = ({ className }: P) => base(<><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>, className);
export const IconArrowDown = ({ className }: P) => base(<><path d="M12 5v14" /><path d="m6 13 6 6 6-6" /></>, className);
export const IconX = ({ className }: P) => base(<><path d="M6 6l12 12M18 6 6 18" /></>, className);
export const IconDatabase = ({ className }: P) => base(<><ellipse cx="12" cy="5" rx="8" ry="3" /><path d="M4 5v6c0 1.7 3.6 3 8 3s8-1.3 8-3V5" /><path d="M4 11v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6" /></>, className);
