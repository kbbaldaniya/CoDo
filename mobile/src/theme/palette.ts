import { useColorScheme } from 'nativewind';

/**
 * Raw colour values for the few places that cannot take class names: icon
 * strokes, the navigation bars, refresh spinners and SVG charts. Values come
 * straight from the CoDo design system (requirements §11.1.3-§11.1.4) and
 * match the Tailwind tokens in tailwind.config.js.
 */
export const palettes = {
  light: {
    primary: '#8B78F6',
    primaryDark: '#7057D9',
    primaryBackground: '#F0ECFF',
    secondary: '#72CDB0',
    peach: '#FFB995',
    blue: '#A9D5FA',
    pink: '#F2B8D0',
    yellow: '#F5D77E',
    background: '#FAF9FD',
    card: '#FFFFFF',
    surface: '#F5F2FC',
    border: '#EEEAF5',
    heading: '#302B45',
    body: '#696579',
    muted: '#A09BAC',
    danger: '#C45C65',
    onPrimary: '#FFFFFF',
  },
  dark: {
    primary: '#A99AFF',
    primaryDark: '#8B78F6',
    primaryBackground: '#39314F',
    secondary: '#83D9BD',
    peach: '#FFC3A5',
    blue: '#A9D5FA',
    pink: '#F4BBD5',
    yellow: '#F5D98C',
    background: '#211E32',
    card: '#2D2941',
    surface: '#373149',
    border: '#443E59',
    heading: '#FFFFFF',
    body: '#D0CADF',
    muted: '#A49DB7',
    danger: '#E07F88',
    onPrimary: '#211E32',
  },
} as const;

export type Palette = { [K in keyof (typeof palettes)['light']]: string };

/** The palette for the theme currently on screen (light, dark or system). */
export function usePalette(): Palette {
  // NativeWind's scheme is the one the class names use, so colours always
  // match the styles (React Native's own value can differ on web).
  return useColorScheme().colorScheme === 'dark' ? palettes.dark : palettes.light;
}
