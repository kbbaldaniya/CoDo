import { type ReactNode } from 'react';
import { View } from 'react-native';
import { SafeAreaView, type Edge } from 'react-native-safe-area-context';
import { useResponsive } from '../../hooks/useResponsive';

interface ScreenProps {
  children: ReactNode;
  /** Applies the responsive horizontal gutter. Turn off for full-bleed lists. */
  padded?: boolean;
  edges?: Edge[];
  className?: string;
}

/** Page shell: safe-area aware, responsive gutters, themed background. */
export function Screen({ children, padded = true, edges = ['top'], className = '' }: ScreenProps) {
  const { gutter } = useResponsive();
  return (
    <SafeAreaView edges={edges} className="flex-1 bg-ink-50 dark:bg-ink-950">
      <View className={`flex-1 ${padded ? gutter : ''} ${className}`}>{children}</View>
    </SafeAreaView>
  );
}

