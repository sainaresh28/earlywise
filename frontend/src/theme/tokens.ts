/* Palette taken from the reference images: teal-blue #1A6F8F on white, deep navy for dark cards, soft sky tints for glass.
   Token names are kept from earlier designs so every page picks the new colours up:
   blue = brand teal-blue, deep = darker teal, night = deep navy, lavender = pale sky tint, lilac = sky tint,
   yellow = light aqua accent (buttons on dark, active pills), mint = faint aqua, amber = star / warning accent. */
export const tokens = {
  colors: {
    ink: '#0B2233',
    night: '#0A2A43',
    muted: '#5E7685',
    paper: '#FFFFFF',
    mist: '#F3F7FA',
    white: '#FFFFFF',
    line: '#DDE8EE',
    blue: '#1A6F8F',
    blueDeep: '#134F68',
    lavender: '#E4F1F6',
    lilac: '#BFDDE9',
    coral: '#F2544B',
    yellow: '#8FD3EA',
    mint: '#D4EEF7',
    amber: '#F5A623',
    slate: '#EAF2F6',
  },
  /* Apple-style continuous corners: everything a step rounder than before */
  radius: { sm: '10px', md: '22px', lg: '24px', xl: '28px', '2xl': '32px', '3xl': '40px' },
  shadow: { soft: '0 30px 70px -28px rgba(10, 42, 67, 0.32)', lift: '0 16px 36px -16px rgba(10, 42, 67, 0.30)' },
};

export type TokenColor = keyof typeof tokens.colors;
