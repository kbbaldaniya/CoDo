import { useWindowDimensions } from 'react-native';

export interface Responsive {
  width: number;
  height: number;
  /** <600dp - phones in portrait */
  isPhone: boolean;
  /** 600-904dp - large phones landscape and small tablets */
  isTablet: boolean;
  /** >=905dp - tablets in landscape */
  isLargeTablet: boolean;
  /** Grid columns for card lists, so tablets do not show one huge column. */
  columns: number;
  /** Horizontal page padding that grows with the screen. */
  gutter: string;
}

/**
 * Breakpoints follow Material's window size classes, which keeps the layout
 * correct on phones and tablets alike (§5 LI-17).
 */
export function useResponsive(): Responsive {
  const { width, height } = useWindowDimensions();
  const isPhone = width < 600;
  const isTablet = width >= 600 && width < 905;
  const isLargeTablet = width >= 905;

  return {
    width,
    height,
    isPhone,
    isTablet,
    isLargeTablet,
    columns: isLargeTablet ? 3 : isTablet ? 2 : 1,
    gutter: isLargeTablet ? 'px-8' : isTablet ? 'px-6' : 'px-4',
  };
}
