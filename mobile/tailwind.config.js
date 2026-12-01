/**
 * Every style in the app comes from these tokens through NativeWind class
 * names. There are no stylesheets and no inline style objects (§17).
 *
 * Colours follow the CoDo design system (requirements §11.1). Each screen
 * pairs a light class with a `dark:` class, and the scales are laid out so
 * those pairs land on the right token of each theme:
 *
 *   App background     bg-ink-50   / dark:bg-ink-950   #FAF9FD / #211E32
 *   Card               bg-white    / dark:bg-ink-900   #FFFFFF / #2D2941
 *   Secondary surface  bg-ink-100  / dark:bg-ink-800   #F5F2FC / #373149
 *   Border             border-ink-200 / dark:border-ink-700  #EEEAF5 / #443E59
 *   Heading            text-ink-900 / dark:text-ink-50 #302B45 / #FFFFFF
 *   Body               text-ink-600 / dark:text-ink-300 #696579 / #D0CADF
 *   Muted              text-ink-400 / dark:text-ink-400 #A09BAC / #A49DB7
 *   Primary            bg-brand-600 / dark:bg-brand-400 #8B78F6 / #A99AFF
 *   Primary background bg-brand-50 / dark:bg-brand-900  #F0ECFF / #39314F
 */
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./App.tsx', './src/**/*.{js,jsx,ts,tsx}'],
  presets: [require('nativewind/preset')],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        // Soft Violet
        brand: {
          50: '#F0ECFF', // Primary Background (light)
          100: '#E6E0FE',
          200: '#D6CDFC',
          300: '#BFB2FA',
          400: '#A99AFF', // Primary (dark theme)
          500: '#9A88F8',
          600: '#8B78F6', // Primary (light theme)
          700: '#7057D9', // Primary Dark - pressed / emphasis
          800: '#5B45B8',
          900: '#39314F', // Primary Background (dark)
        },
        // Supporting pastels
        lavender: '#D6CDFC',
        mint: { DEFAULT: '#72CDB0', dark: '#83D9BD' }, // Secondary - positive actions
        peach: { DEFAULT: '#FFB995', dark: '#FFC3A5' }, // Notifications and highlights
        babyblue: '#A9D5FA',
        rose: { DEFAULT: '#F2B8D0', dark: '#F4BBD5' },
        sun: { DEFAULT: '#F5D77E', dark: '#F5D98C' },
        accent: '#FFB995', // notification badges
        ink: {
          50: '#FAF9FD', // App Background (light)
          100: '#F5F2FC', // Secondary Surface (light)
          200: '#EEEAF5', // Border (light)
          300: '#D9D4E4',
          400: '#A09BAC', // Muted text
          500: '#85809A',
          600: '#696579', // Body text (light)
          700: '#443E59', // Border (dark)
          800: '#373149', // Secondary Surface (dark)
          900: '#2D2941', // Card (dark) / heading-ish text (light)
          950: '#211E32', // App Background (dark)
        },
        heading: '#302B45',
        // Two states people see: pending (orange) and completed (green).
        status: {
          pending: '#F5A142',
          progress: '#F5A142',
          completed: '#3FBF8A',
          overdue: '#C45C65',
        },
        priority: {
          low: '#A09BAC',
          medium: '#A9D5FA',
          high: '#FFB995',
          urgent: '#C45C65',
        },
      },
      fontFamily: {
        inter: ['Inter_400Regular'],
        'inter-medium': ['Inter_500Medium'],
        'inter-semibold': ['Inter_600SemiBold'],
        'inter-bold': ['Inter_700Bold'],
      },
      fontSize: {
        '2xs': '10px',
      },
      borderRadius: {
        xl: '14px',
        '2xl': '20px',
        '3xl': '28px',
      },
    },
  },
  plugins: [],
};
