import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { Text } from '../../components/ui/Text';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { ErrorBanner } from '../../components/ui/States';
import { IconTile, type IconName } from '../../components/ui/Icon';
import { groupColors, groupIcons } from '../../theme/tokens';
import { ApiError } from '../../api/client';
import * as groupsApi from '../../api/groups.api';
import { useAppStore } from '../../store/appStore';
import { titleRules } from '../../utils/validation';
import type { RootScreenProps } from '../../navigation/types';
import { KeyboardSafe } from '../../components/ui/KeyboardSafe';

interface FormValues {
  title: string;
  description: string;
}

export function CreateGroupScreen({ navigation }: RootScreenProps<'CreateGroup'>) {
  const invalidate = useAppStore((state) => state.invalidate);
  const [color, setColor] = useState(groupColors[0]);
  const [icon, setIcon] = useState<IconName>('home');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({ defaultValues: { title: '', description: '' } });

  const onSubmit = async (values: FormValues) => {
    setSubmitting(true);
    setFormError(null);
    try {
      const { group } = await groupsApi.createGroup({
        title: values.title.trim(),
        description: values.description.trim() || null,
        color,
        icon,
      });
      invalidate();
      navigation.replace('GroupDetail', { groupId: group.id });
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Could not create the group.');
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
        <View className="w-full max-w-2xl self-center">
          {formError ? <ErrorBanner message={formError} /> : null}

          <View className="mb-6 items-center">
            <IconTile name={icon} color={color} size={72} />
          </View>

          <View className="gap-4">
            <Controller
              control={control}
              name="title"
              rules={titleRules('Group name')}
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Group name"
                  placeholder="Grocery, Room Cleaning, Weekend Trip…"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  error={errors.title?.message}
                  required
                />
              )}
            />

            <Controller
              control={control}
              name="description"
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Description"
                  placeholder="What is this group for? (optional)"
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
                    accessibilityLabel={`Colour ${option}`}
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

            <View>
              <Text variant="label" className="mb-2">
                Icon
              </Text>
              <View className="flex-row flex-wrap gap-3">
                {groupIcons.map((option) => (
                  <Pressable
                    key={option}
                    accessibilityRole="button"
                    accessibilityLabel={`Icon ${option}`}
                    accessibilityState={{ selected: icon === option }}
                    onPress={() => setIcon(option)}
                    className={`rounded-xl ${icon === option ? 'border-2 border-brand-600' : 'border-2 border-transparent'}`}
                  >
                    <IconTile name={option} color={color} size={48} />
                  </Pressable>
                ))}
              </View>
            </View>

            <Button
              label="Create group"
              onPress={handleSubmit(onSubmit)}
              loading={submitting}
              size="lg"
              className="mt-2"
            />
            <Button label="Cancel" variant="ghost" onPress={() => navigation.goBack()} />
          </View>
        </View>
      </ScrollView>
    </KeyboardSafe>
  );
}
