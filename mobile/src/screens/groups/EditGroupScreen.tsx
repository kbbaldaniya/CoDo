import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { Text } from '../../components/ui/Text';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ErrorBanner, Loading, SuccessBanner } from '../../components/ui/States';
import { IconTile, type IconName } from '../../components/ui/Icon';
import { groupColors, groupIcons } from '../../theme/tokens';
import { useAsync } from '../../hooks/useAsync';
import { useAppStore } from '../../store/appStore';
import { ApiError } from '../../api/client';
import * as groupsApi from '../../api/groups.api';
import { titleRules } from '../../utils/validation';
import type { RootScreenProps } from '../../navigation/types';
import { KeyboardSafe } from '../../components/ui/KeyboardSafe';

interface FormValues {
  title: string;
  description: string;
}

/** Group settings. Editing is admin-only; leaving is available to everyone (§4). */
export function EditGroupScreen({ navigation, route }: RootScreenProps<'EditGroup'>) {
  const { groupId } = route.params;
  const invalidate = useAppStore((state) => state.invalidate);

  const group = useAsync(() => groupsApi.getGroup(groupId), [groupId]);
  const detail = group.data?.group;
  const isAdmin = detail?.myRole === 'admin';

  const [color, setColor] = useState('#8B78F6');
  const [icon, setIcon] = useState<IconName>('home');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<'delete' | 'leave' | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<FormValues>({ defaultValues: { title: '', description: '' } });

  useEffect(() => {
    if (!detail) return;
    reset({ title: detail.title, description: detail.description ?? '' });
    setColor(detail.color);
    setIcon(detail.icon as IconName);
  }, [detail, reset]);

  const onSave = async (values: FormValues) => {
    setSaving(true);
    setFormError(null);
    setSaved(false);
    try {
      await groupsApi.updateGroup(groupId, {
        title: values.title.trim(),
        description: values.description.trim() || null,
        color,
        icon,
      });
      invalidate();
      setSaved(true);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Could not save the group.');
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async () => {
    setActionLoading(true);
    try {
      await groupsApi.deleteGroup(groupId);
      invalidate();
      navigation.navigate('Tabs');
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Could not delete the group.');
    } finally {
      setActionLoading(false);
      setConfirm(null);
    }
  };

  const onLeave = async () => {
    setActionLoading(true);
    try {
      await groupsApi.leaveGroup(groupId);
      invalidate();
      navigation.navigate('Tabs');
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Could not leave the group.');
    } finally {
      setActionLoading(false);
      setConfirm(null);
    }
  };

  if (group.loading && !detail) return <Loading />;

  return (
    <KeyboardSafe>
      <ScrollView
        className="flex-1 bg-ink-50 dark:bg-ink-950"
        contentContainerClassName="p-4 pb-10 md:px-6"
        keyboardShouldPersistTaps="handled"
      >
        <View className="w-full max-w-2xl self-center">
          {formError ? <ErrorBanner message={formError} /> : null}
          {saved ? <SuccessBanner message="Group updated." /> : null}

          {!isAdmin ? (
            <Card className="mb-4">
              <Text variant="caption">
                Only group admins can change these details. You can still leave the group below.
              </Text>
            </Card>
          ) : null}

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
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  editable={isAdmin}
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
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  editable={isAdmin}
                  multiline
                />
              )}
            />

            {isAdmin ? (
              <>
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
                        <View
                          className="h-7 w-7 rounded-full"
                          style={{ backgroundColor: option }}
                        />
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
                        accessibilityState={{ selected: icon === option }}
                        onPress={() => setIcon(option)}
                        className={`rounded-xl ${
                          icon === option
                            ? 'border-2 border-brand-600'
                            : 'border-2 border-transparent'
                        }`}
                      >
                        <IconTile name={option} color={color} size={48} />
                      </Pressable>
                    ))}
                  </View>
                </View>

                <Button
                  label="Save changes"
                  onPress={handleSubmit(onSave)}
                  loading={saving}
                  size="lg"
                />
              </>
            ) : null}
          </View>

          <View className="mt-8 gap-3">
            <Button
              label="Members & roles"
              variant="outline"
              onPress={() => navigation.navigate('GroupMembers', { groupId })}
            />
            {isAdmin ? (
              <Button
                label="Pending invitations"
                variant="outline"
                onPress={() => navigation.navigate('GroupInvitations', { groupId })}
              />
            ) : null}
            <Button label="Leave group" variant="outline" onPress={() => setConfirm('leave')} />
            {isAdmin ? (
              <Button label="Delete group" variant="danger" onPress={() => setConfirm('delete')} />
            ) : null}
          </View>
        </View>

        <ConfirmDialog
          visible={confirm === 'delete'}
          title="Delete this group?"
          message="Every list, item and comment in this group will be removed for all members. This cannot be undone."
          confirmLabel="Delete group"
          destructive
          loading={actionLoading}
          onConfirm={onDelete}
          onCancel={() => setConfirm(null)}
        />
        <ConfirmDialog
          visible={confirm === 'leave'}
          title="Leave this group?"
          message="You will stop seeing its lists and items, and any open items assigned to you will be unassigned."
          confirmLabel="Leave"
          destructive
          loading={actionLoading}
          onConfirm={onLeave}
          onCancel={() => setConfirm(null)}
        />
      </ScrollView>
    </KeyboardSafe>
  );
}
