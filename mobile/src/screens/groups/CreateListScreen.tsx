import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { Text } from '../../components/ui/Text';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { ErrorBanner } from '../../components/ui/States';
import { groupColors } from '../../theme/tokens';
import { ApiError } from '../../api/client';
import * as tasksApi from '../../api/tasks.api';
import { useAppStore } from '../../store/appStore';
import { titleRules } from '../../utils/validation';
import type { RootScreenProps } from '../../navigation/types';
import { KeyboardSafe } from '../../components/ui/KeyboardSafe';

const SUGGESTIONS = ['Weekly shopping', 'Cleaning tasks', 'Monthly bills', 'Repairs', 'Trip plan'];

export function CreateListScreen({ navigation, route }: RootScreenProps<'CreateList'>) {
  const { groupId } = route.params;
  const invalidate = useAppStore((state) => state.invalidate);
  const [color, setColor] = useState(groupColors[1]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors },
  } = useForm<{ title: string; description: string }>({
    defaultValues: { title: '', description: '' },
  });

  const onSubmit = async (values: { title: string; description: string }) => {
    setSubmitting(true);
    setFormError(null);
    try {
      const { list } = await tasksApi.createList(groupId, {
        title: values.title.trim(),
        description: values.description.trim() || null,
        color,
      });
      invalidate();
      // Back to the group with the new list's tab open, ready for its first item.
      navigation.popTo('GroupDetail', { groupId, listId: list.id });
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Could not create the list.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardSafe>
      <ScrollView
        className="flex-1 bg-ink-50 dark:bg-ink-950"
        contentContainerClassName="p-4 pb-10 md:px-6"
        keyboardShouldPersistTaps="handled"
      >
        <View className="w-full max-w-2xl gap-4 self-center">
          {formError ? <ErrorBanner message={formError} /> : null}

          <Controller
            control={control}
            name="title"
            rules={titleRules('List name')}
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="List name"
                placeholder="Weekly shopping"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.title?.message}
                required
              />
            )}
          />

          <View>
            <Text variant="label" className="mb-2">
              Quick picks
            </Text>
            <View className="flex-row flex-wrap gap-2">
              {SUGGESTIONS.map((suggestion) => (
                <Pressable
                  key={suggestion}
                  accessibilityRole="button"
                  onPress={() => setValue('title', suggestion, { shouldValidate: true })}
                  className="rounded-full border border-ink-200 bg-white px-3 py-2 active:opacity-70 dark:border-ink-700 dark:bg-ink-900"
                >
                  <Text className="text-[13px] text-ink-600 dark:text-ink-300">{suggestion}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <Controller
            control={control}
            name="description"
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Description"
                placeholder="Optional"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                multiline
              />
            )}
          />

          <View>
            <Text variant="label" className="mb-2">
              Colour
            </Text>
            <View className="flex-row flex-wrap gap-3">
              {groupColors.map((option) => (
                <Pressable
                  key={option}
                  accessibilityRole="button"
                  accessibilityState={{ selected: color === option }}
                  onPress={() => setColor(option)}
                  className={`h-10 w-10 items-center justify-center rounded-full ${
                    color === option ? 'border-2 border-ink-900 dark:border-white' : ''
                  }`}
                >
                  <View className="h-7 w-7 rounded-full" style={{ backgroundColor: option }} />
                </Pressable>
              ))}
            </View>
          </View>

          <Button
            label="Create list"
            onPress={handleSubmit(onSubmit)}
            loading={submitting}
            size="lg"
          />
          <Button label="Cancel" variant="ghost" onPress={() => navigation.goBack()} />
        </View>
      </ScrollView>
    </KeyboardSafe>
  );
}
