import { tokens } from './src/theme/tokens.ts';

export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: { ink: tokens.colors.ink, night: tokens.colors.night, muted: tokens.colors.muted, paper: tokens.colors.paper, mist: tokens.colors.mist, white: tokens.colors.white, line: tokens.colors.line, blue: tokens.colors.blue, deep: tokens.colors.blueDeep, lavender: tokens.colors.lavender, lilac: tokens.colors.lilac, coral: tokens.colors.coral, yellow: tokens.colors.yellow, mint: tokens.colors.mint, lime: tokens.colors.mint, slate: tokens.colors.slate, amber: tokens.colors.amber },
      boxShadow: { soft: tokens.shadow.soft, lift: tokens.shadow.lift },
      borderRadius: tokens.radius,
      fontFamily: { sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'SF Pro Text', 'ui-sans-serif', 'system-ui', 'sans-serif'], display: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'SF Pro Display', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      keyframes: {
        floaty: { '0%,100%': { transform: 'translateY(0) rotate(0deg)' }, '50%': { transform: 'translateY(-10px) rotate(1.2deg)' } },
        sweep: { '0%': { transform: 'translateX(-100%)' }, '100%': { transform: 'translateX(100%)' } },
        pulseRing: { '0%': { transform: 'scale(.9)', opacity: '.7' }, '100%': { transform: 'scale(1.9)', opacity: '0' } },
      },
      animation: { floaty: 'floaty 7s ease-in-out infinite', sweep: 'sweep 2.4s ease-in-out infinite', pulseRing: 'pulseRing 1.8s ease-out infinite' },
    },
  },
  plugins: [],
};
