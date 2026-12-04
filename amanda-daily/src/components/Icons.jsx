// Ícones de traço fino, desenhados à mão (24×24).
const P = {
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4" /></>,
  calendar: <><rect x="3.5" y="5" width="17" height="15.5" rx="4" /><path d="M3.5 10h17M8 3v4M16 3v4" /></>,
  tag: <><path d="M3.5 12.2V5.5a2 2 0 0 1 2-2h6.7l8.3 8.3a2 2 0 0 1 0 2.8l-6 6a2 2 0 0 1-2.8 0z" /><circle cx="8.3" cy="8.3" r="1.4" /></>,
  chart: <><path d="M4 20V10M10 20V4M16 20v-7M21 20H3" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  left: <path d="m14.5 6-6 6 6 6" />,
  right: <path d="m9.5 6 6 6-6 6" />,
  up: <path d="m6 14.5 6-6 6 6" />,
  down: <path d="m6 9.5 6 6 6-6" />,
  repeat: <><path d="M17 3.5 20 6.5l-3 3" /><path d="M4 11.5v-1a4 4 0 0 1 4-4h12M7 20.5l-3-3 3-3" /><path d="M20 12.5v1a4 4 0 0 1-4 4H4" /></>,
  clock: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  bell: <><path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></>,
  trash: <><path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13" /></>,
  pause: <path d="M9 5.5v13M15 5.5v13" />,
  play: <path d="M8 5.5v13l10-6.5z" />,
  settings: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2.2" /><circle cx="9" cy="17" r="2.2" /></>,
  sort: <path d="M8 4v16M4.5 7.5 8 4l3.5 3.5M16 20V4M12.5 16.5 16 20l3.5-3.5" />,
  pencil: <><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></>,
  filter: <path d="M4 6h16M7 12h10M10 18h4" />,
  cloudoff: <><path d="M3 3l18 18" /><path d="M8 8.2A5 5 0 0 0 7 18h9.5M20.3 16.5A3.5 3.5 0 0 0 17.5 11h-.6A5.5 5.5 0 0 0 10 6.3" /></>,
  download: <><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 20h14" /></>,
  logout: <><path d="M14 4.5h4a1.5 1.5 0 0 1 1.5 1.5v12a1.5 1.5 0 0 1-1.5 1.5h-4M10 16.5 5.5 12 10 7.5M5.5 12H15" /></>,
  // ícones de categoria
  sparkle: <path d="M12 3c.5 4.5 2.5 6.5 9 9-6.5 2.5-8.5 4.5-9 9-.5-4.5-2.5-6.5-9-9 6.5-2.5 8.5-4.5 9-9z" />,
  heart: <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7.5 2.8C19.5 15.4 12 20 12 20z" />,
  leaf: <><path d="M5 19c0-8 5-13 15-14-1 10-6 15-14 15" /><path d="M5 19 13 11" /></>,
  brain: <><path d="M12 5.5a3 3 0 0 0-5.5-1.2A3 3 0 0 0 4 8.5a3 3 0 0 0 .2 5.3A3.2 3.2 0 0 0 9 18.7a3 3 0 0 0 3 .8V5.5z" /><path d="M12 5.5a3 3 0 0 1 5.5-1.2A3 3 0 0 1 20 8.5a3 3 0 0 1-.2 5.3 3.2 3.2 0 0 1-4.8 4.9 3 3 0 0 1-3 .8" /></>,
  briefcase: <><rect x="3.5" y="7" width="17" height="12.5" rx="3" /><path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7M3.5 12.5h17" /></>,
  drop: <path d="M12 3.5s6 6.3 6 10.5a6 6 0 0 1-12 0c0-4.2 6-10.5 6-10.5z" />,
  dumbbell: <path d="M6.5 7v10M17.5 7v10M3.5 9.5v5M20.5 9.5v5M6.5 12h11" />,
  book: <><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM20 5.5A1.5 1.5 0 0 0 18.5 4H13v16h5.5a1.5 1.5 0 0 0 1.5-1.5z" /></>,
  home: <><path d="M4 10.5 12 4l8 6.5V19a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19z" /><path d="M9.5 20.5v-6h5v6" /></>,
  flower: <><circle cx="12" cy="9" r="2" /><path d="M12 7a2.5 2.5 0 1 1 2.4-3.2A2.5 2.5 0 1 1 15.6 9a2.5 2.5 0 1 1-1.2 4.2A2.5 2.5 0 1 1 9.6 13.2 2.5 2.5 0 1 1 8.4 9a2.5 2.5 0 1 1 1.2-5.2A2.5 2.5 0 0 1 12 7z" /><path d="M12 13.5V21M12 18c-2.5 0-4-1-4.5-2.5" /></>,
  coffee: <><path d="M4.5 9h12v5.5a5 5 0 0 1-5 5h-2a5 5 0 0 1-5-5z" /><path d="M16.5 10.5h1.5a2.5 2.5 0 0 1 0 5h-1.6M8.5 3.5v2.5M12.5 3.5v2.5" /></>,
  star: <path d="m12 3.8 2.5 5.1 5.6.8-4 4 .9 5.6-5-2.7-5 2.7.9-5.6-4-4 5.6-.8z" />,
  moon: <path d="M19.5 14.5A8 8 0 0 1 9.5 4.5a8 8 0 1 0 10 10z" />,
  cart: <><path d="M3.5 4.5h2l2.2 10.5h10.5l2-7.5H6.4" /><circle cx="9" cy="19" r="1.3" /><circle cx="17" cy="19" r="1.3" /></>,
  music: <><path d="M9 18V5.5l11-2V16" /><circle cx="6.5" cy="18" r="2.5" /><circle cx="17.5" cy="16" r="2.5" /></>,
  paw: <><circle cx="7" cy="10" r="1.7" /><circle cx="17" cy="10" r="1.7" /><circle cx="10" cy="6" r="1.7" /><circle cx="14" cy="6" r="1.7" /><path d="M12 12.5c-3 0-5 3.4-5 5.3 0 1.7 1.6 2.2 3 1.7 1.3-.4 2.7-.4 4 0 1.4.5 3-.1 3-1.7 0-1.9-2-5.3-5-5.3z" /></>,
}
export const CATEGORY_ICONS = ['sparkle', 'heart', 'leaf', 'brain', 'briefcase', 'drop', 'dumbbell', 'book', 'home', 'flower', 'coffee', 'star', 'moon', 'cart', 'music', 'paw']
export const ICON_LABELS = { sparkle: 'Brilho', heart: 'Coração', leaf: 'Folha', brain: 'Mente', briefcase: 'Maleta', drop: 'Gota', dumbbell: 'Halter', book: 'Livro', home: 'Casa', flower: 'Flor', coffee: 'Café', star: 'Estrela', moon: 'Lua', cart: 'Compras', music: 'Música', paw: 'Pet' }

export function Icon({ name, size = 22, stroke = 1.8, className, title }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden={title ? undefined : true} role={title ? 'img' : undefined}>
      {title && <title>{title}</title>}
      {P[name] || P.sparkle}
    </svg>
  )
}

export function Logo({ size = 22 }) {
  return (
    <span className="logo" style={{ fontSize: size }} role="img" aria-label="Amanda Daily">
      <svg className="logo-mark" width={size * 0.95} height={size * 0.95} viewBox="0 0 24 24" aria-hidden="true">
        <path fill="#F2619C" d="M12 1.5c.8 6.2 3.3 8.7 10.5 10.5-7.2 1.8-9.7 4.3-10.5 10.5C11.2 16.3 8.7 13.8 1.5 12 8.7 10.2 11.2 7.7 12 1.5z" />
      </svg>
      Amanda <em>Daily</em>
    </span>
  )
}
