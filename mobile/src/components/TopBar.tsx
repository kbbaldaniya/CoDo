import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Svg, { Circle, Path } from 'react-native-svg';
import { Text } from './ui/Text';
import { Icon } from './ui/Icon';
import { CountBadge } from './ui/Badge';
import { Sheet, SheetOption } from './ui/Sheet';
import { useAppStore } from '../store/appStore';
import { useThemeStore, type ThemePreference } from '../store/themeStore';
import { usePalette } from '../theme/palette';
import type { RootStackParamList } from '../navigation/types';

const THEME_OPTIONS: { value: ThemePreference; label: string; description: string }[] = [
  { value: 'light', label: 'Light', description: 'Soft cream background with white cards' },
  { value: 'dark', label: 'Dark', description: 'Deep plum background, easier at night' },
  {
    value: 'system',
    label: 'System default',
    description: 'Follow your phone’s appearance setting',
  },
];

/** Sun for light, moon for dark, half-filled circle for "follow the system". */
function ThemeGlyph({ preference, color }: { preference: ThemePreference; color: string }) {
  if (preference === 'dark') {
    return (
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
        <Path
          d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"
          stroke={color}
          strokeWidth={1.8}
          strokeLinejoin="round"
        />
      </Svg>
    );
  }
  if (preference === 'system') {
    return (
      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
        <Circle cx={12} cy={12} r={8.5} stroke={color} strokeWidth={1.8} />
        <Path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={4} stroke={color} strokeWidth={1.8} />
      <Path
        d="M12 2.5v2M12 19.5v2M4.6 4.6 6 6M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
      />
    </Svg>
  );
}

interface Props {
  title: string;
  subtitle?: string;
  /** Screen-specific buttons, shown before the theme and notification buttons. */
  actions?: ReactNode;
}

/**
 * Header for the main tabs: the page title, plus the two things people want
 * from anywhere - switching the theme and checking notifications.
 */
export function TopBar({ title, subtitle, actions }: Props) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const colors = usePalette();
  const unreadCount = useAppStore((state) => state.unreadCount);
  const preference = useThemeStore((state) => state.preference);
  const setPreference = useThemeStore((state) => state.setPreference);
  const [themeOpen, setThemeOpen] = useState(false);

  return (
    <View className="flex-row items-center gap-2 px-4 pb-3 pt-2 md:px-6">
      <View className="flex-1">
        {subtitle ? (
          <Text variant="caption" numberOfLines={1}>
            {subtitle}
          </Text>
        ) : null}
        <Text variant="display" numberOfLines={1}>
          {title}
        </Text>
      </View>

      {actions}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Change theme"
        onPress={() => setThemeOpen(true)}
        hitSlop={6}
        className="h-10 w-10 items-center justify-center rounded-full bg-white active:opacity-70 dark:bg-ink-900"
      >
        <ThemeGlyph preference={preference} color={colors.primary} />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={
          unreadCount > 0 ? `Notifications, ${unreadCount} unread` : 'Notifications'
        }
        onPress={() => navigation.navigate('Notifications')}
        hitSlop={6}
        className="h-10 w-10 items-center justify-center rounded-full bg-white active:opacity-70 dark:bg-ink-900"
      >
        <Icon name="bell" size={20} color={colors.primary} />
        {unreadCount > 0 ? (
          <View className="absolute -right-1 -top-1">
            <CountBadge count={unreadCount} />
          </View>
        ) : null}
      </Pressable>

      <Sheet visible={themeOpen} title="Theme" onClose={() => setThemeOpen(false)}>
        {THEME_OPTIONS.map((option) => (
          <SheetOption
            key={option.value}
            label={option.label}
            description={option.description}
            selected={preference === option.value}
            leading={<ThemeGlyph preference={option.value} color={colors.primary} />}
            onPress={() => {
              setPreference(option.value);
              setThemeOpen(false);
            }}
          />
        ))}
      </Sheet>
    </View>
  );
}
