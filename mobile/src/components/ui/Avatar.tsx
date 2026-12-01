import { Image, View } from 'react-native';
import { Text } from './Text';
import { avatarTint } from '../../utils/format';
import type { Presence } from '../../types/api';

interface Props {
  name: string;
  initials?: string | null;
  imageUrl?: string | null;
  seed?: number | string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  presence?: Presence | null;
}

// Pixel sizes too: in a browser, images ignore size class names.
const SIZES = {
  xs: { px: 28, box: 'h-7 w-7', text: 'text-[10px] leading-[12px]', dot: 'h-2 w-2' },
  sm: { px: 36, box: 'h-9 w-9', text: 'text-[12px] leading-[14px]', dot: 'h-2.5 w-2.5' },
  md: { px: 44, box: 'h-11 w-11', text: 'text-[14px] leading-[17px]', dot: 'h-3 w-3' },
  lg: { px: 80, box: 'h-20 w-20', text: 'text-[26px] leading-[30px]', dot: 'h-4 w-4' },
};

function initialsFrom(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Profile picture when there is one, otherwise the person's initials on a
 * stable colour (§3 "avatar with first letters of name and surname").
 */
export function Avatar({ name, initials, imageUrl, seed, size = 'md', presence }: Props) {
  const sizing = SIZES[size];
  const label = initials ?? initialsFrom(name);

  return (
    <View className="relative">
      {imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          accessibilityIgnoresInvertColors
          accessibilityLabel={`${name}'s profile picture`}
          style={{ width: sizing.px, height: sizing.px, borderRadius: sizing.px / 2 }}
          className="bg-ink-200"
        />
      ) : (
        <View
          accessibilityLabel={name}
          className={`${sizing.box} ${avatarTint(seed ?? name)} items-center justify-center rounded-full`}
        >
          <Text
            numberOfLines={1}
            adjustsFontSizeToFit
            className={`${sizing.text} font-semibold text-white dark:text-white`}
          >
            {label}
          </Text>
        </View>
      )}
      {presence ? (
        <View
          accessibilityLabel={presence === 'active' ? 'Active now' : 'Inactive'}
          className={`absolute -bottom-0.5 -right-0.5 ${sizing.dot} rounded-full border-2 border-white dark:border-ink-900 ${
            presence === 'active' ? 'bg-emerald-500' : 'bg-ink-400'
          }`}
        />
      ) : null}
    </View>
  );
}
