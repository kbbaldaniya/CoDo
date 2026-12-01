import { useState } from 'react';
import { Pressable, TextInput, View, type TextInputProps } from 'react-native';
import { Text } from './Text';

interface Props extends Omit<TextInputProps, 'className'> {
  label?: string;
  error?: string;
  hint?: string;
  required?: boolean;
  /** Renders a show/hide toggle and starts obscured. */
  secure?: boolean;
  multiline?: boolean;
}

/** Labelled text field with inline validation messaging (§11). */
export function Input({
  label,
  error,
  hint,
  required = false,
  secure = false,
  multiline = false,
  ...rest
}: Props) {
  const [focused, setFocused] = useState(false);
  const [revealed, setRevealed] = useState(false);

  const borderClass = error
    ? 'border-red-400 dark:border-red-500'
    : focused
      ? 'border-brand-500'
      : 'border-ink-200 dark:border-ink-700';

  return (
    <View className="w-full">
      {label ? (
        <Text variant="label" className="mb-1.5">
          {label}
          {required ? <Text className="text-red-500"> *</Text> : null}
        </Text>
      ) : null}

      <View
        className={`flex-row items-center rounded-xl border bg-white dark:bg-ink-900 ${borderClass}`}
      >
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor="#A09BAC"
          secureTextEntry={secure && !revealed}
          multiline={multiline}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          className={`flex-1 px-3.5 font-inter text-[15px] text-heading dark:text-white ${
            multiline ? 'h-28 py-3' : 'h-12 py-0'
          }`}
          textAlignVertical={multiline ? 'top' : 'center'}
          {...rest}
        />
        {secure ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={revealed ? 'Hide password' : 'Show password'}
            onPress={() => setRevealed((prev) => !prev)}
            className="px-3.5 py-3"
          >
            <Text className="text-xs font-semibold text-brand-600 dark:text-brand-400">
              {revealed ? 'Hide' : 'Show'}
            </Text>
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <Text className="mt-1.5 text-xs text-red-600 dark:text-red-400">{error}</Text>
      ) : hint ? (
        <Text variant="caption" className="mt-1.5">
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
