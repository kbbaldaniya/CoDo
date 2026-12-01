import { ActivityIndicator, View } from 'react-native';
import { Text } from './Text';
import { Button } from './Button';
import type { ApiError } from '../../api/client';

export function Loading({ label = 'Loading…' }: { label?: string }) {
  return (
    <View className="flex-1 items-center justify-center gap-3 py-16">
      <ActivityIndicator size="large" color="#8B78F6" />
      <Text variant="caption">{label}</Text>
    </View>
  );
}

export function InlineLoading() {
  return (
    <View className="items-center py-6">
      <ActivityIndicator color="#8B78F6" />
    </View>
  );
}

/** Friendly empty state with an optional primary action (§11). */
export function EmptyState({
  emoji = '✨',
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}: {
  emoji?: string;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}) {
  return (
    <View className="items-center justify-center gap-2 px-6 py-16">
      <Text className="text-4xl">{emoji}</Text>
      <Text variant="heading" className="mt-2 text-center">
        {title}
      </Text>
      {description ? (
        <Text variant="caption" className="max-w-xs text-center leading-5">
          {description}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <View className="mt-4 w-48">
          <Button label={actionLabel} onPress={onAction} size="sm" />
        </View>
      ) : null}
      {secondaryLabel && onSecondary ? (
        <View className="w-48">
          <Button label={secondaryLabel} onPress={onSecondary} size="sm" variant="ghost" />
        </View>
      ) : null}
    </View>
  );
}

/**
 * Error view that distinguishes "you are offline" from "the server said no",
 * because the two need different actions from the user (§5 LI-16).
 */
export function ErrorState({ error, onRetry }: { error: ApiError; onRetry?: () => void }) {
  return (
    <View className="items-center justify-center gap-2 px-6 py-16">
      <Text className="text-4xl">{error.isNetworkError ? '\u{1F4F6}' : '⚠️'}</Text>
      <Text variant="heading" className="mt-2 text-center">
        {error.isNetworkError ? 'No connection' : 'Something went wrong'}
      </Text>
      <Text variant="caption" className="max-w-xs text-center leading-5">
        {error.message}
      </Text>
      {onRetry ? (
        <View className="mt-4 w-40">
          <Button label="Try again" variant="outline" size="sm" onPress={onRetry} />
        </View>
      ) : null}
    </View>
  );
}

/** Non-blocking banner for errors on a screen that already has content. */
export function ErrorBanner({ message }: { message: string }) {
  return (
    <View className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 dark:border-red-500/30 dark:bg-red-500/10">
      <Text className="text-[13px] text-red-700 dark:text-red-300">{message}</Text>
    </View>
  );
}

export function SuccessBanner({ message }: { message: string }) {
  return (
    <View className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 dark:border-emerald-500/30 dark:bg-emerald-500/10">
      <Text className="text-[13px] text-emerald-700 dark:text-emerald-300">{message}</Text>
    </View>
  );
}
