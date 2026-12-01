import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { Text } from '../../components/ui/Text';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Sheet, SheetOption } from '../../components/ui/Sheet';
import { ErrorBanner, SuccessBanner } from '../../components/ui/States';
import { ApiError } from '../../api/client';
import * as groupsApi from '../../api/groups.api';
import { useAppStore } from '../../store/appStore';
import { emailRules } from '../../utils/validation';
import type { GroupRole } from '../../types/api';
import type { RootScreenProps } from '../../navigation/types';
import { KeyboardSafe } from '../../components/ui/KeyboardSafe';

/**
 * Invite by email (§4 GR-03, GR-04). CoDo does not send the email itself (that
 * needs a paid server): the invitation shows in the app as soon as they sign
 * in or sign up with that address. The join link reaches anyone else.
 */
export function InviteMemberScreen({ navigation, route }: RootScreenProps<'InviteMember'>) {
  const { groupId } = route.params;
  const invalidate = useAppStore((state) => state.invalidate);

  const [role, setRole] = useState<GroupRole>('member');
  const [rolePicker, setRolePicker] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<{ contact: string }>({ defaultValues: { contact: '' } });

  const onSubmit = async ({ contact }: { contact: string }) => {
    const value = contact.trim();
    setSubmitting(true);
    setFormError(null);
    try {
      await groupsApi.inviteMember(groupId, { email: value }, role);
      invalidate();
      setSentTo(value);
      reset({ contact: '' });
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Could not send the invitation.');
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
          {sentTo ? (
            <SuccessBanner
              message={`Invitation ready for ${sentTo}. Let them know - it shows in CoDo when they sign in (or sign up) with this email, and they have 7 days to accept.`}
            />
          ) : null}

          <View className="gap-4">
            <Controller
              control={control}
              name="contact"
              rules={emailRules}
              render={({ field: { onChange, onBlur, value } }) => (
                <Input
                  label="Email"
                  placeholder="name@example.com"
                  value={value}
                  onChangeText={onChange}
                  onBlur={onBlur}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="email-address"
                  error={errors.contact?.message}
                  hint="They accept it in CoDo after signing in with this email. Tip: the group's join link or QR code works for anyone."
                  required
                />
              )}
            />

            <Card onPress={() => setRolePicker(true)} accessibilityLabel="Choose a role">
              <View className="flex-row items-center justify-between">
                <View className="flex-1">
                  <Text variant="label">Role</Text>
                  <Text variant="heading" className="mt-0.5 text-[15px]">
                    {role === 'admin' ? 'Group admin' : 'Member'}
                  </Text>
                </View>
                <Text className="text-sm font-semibold text-brand-600 dark:text-brand-400">
                  Change
                </Text>
              </View>
            </Card>

            <Button
              label="Send invitation"
              onPress={handleSubmit(onSubmit)}
              loading={submitting}
              size="lg"
            />
            <Button
              label={sentTo ? 'Done' : 'Cancel'}
              variant="ghost"
              onPress={() => navigation.goBack()}
            />
          </View>

          <Text variant="caption" className="mt-6 px-1 leading-4">
            Invitations expire after 7 days. You can see the status of every invitation — pending,
            accepted, rejected or expired — on the group's invitations screen.
          </Text>
        </View>

        <Sheet visible={rolePicker} title="Role in this group" onClose={() => setRolePicker(false)}>
          <SheetOption
            label="Member"
            description="Create lists, add items and update tasks"
            selected={role === 'member'}
            onPress={() => {
              setRole('member');
              setRolePicker(false);
            }}
          />
          <SheetOption
            label="Group admin"
            description="Everything a member can do, plus manage the group, its roles and invitations"
            selected={role === 'admin'}
            onPress={() => {
              setRole('admin');
              setRolePicker(false);
            }}
          />
        </Sheet>
      </ScrollView>
    </KeyboardSafe>
  );
}
