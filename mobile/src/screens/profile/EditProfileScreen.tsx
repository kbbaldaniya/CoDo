import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { Text } from '../../components/ui/Text';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Avatar } from '../../components/ui/Avatar';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { ErrorBanner, SuccessBanner } from '../../components/ui/States';
import { useAuthStore } from '../../store/authStore';
import { ApiError } from '../../api/client';
import * as authApi from '../../api/auth.api';
import { nameRules } from '../../utils/validation';
import type { RootScreenProps } from '../../navigation/types';
import { KeyboardSafe } from '../../components/ui/KeyboardSafe';
import { pickPhoto } from '../../utils/photo';
import { uploadImage } from '../../utils/upload';

export function EditProfileScreen({ navigation }: RootScreenProps<'EditProfile'>) {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const logout = useAuthStore((state) => state.logout);

  const [profileImage, setProfileImage] = useState<string | null>(user?.profileImage ?? null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  /** A newly chosen photo, uploaded when the profile is saved. */
  const [pendingPhoto, setPendingPhoto] = useState<string | null>(null);
  // Deleting is confirmed with the account password.
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<{ name: string }>({ defaultValues: { name: user?.name ?? '' } });

  const pickImage = async () => {
    setError(null);
    try {
      const photo = await pickPhoto('library');
      if (!photo) return;
      setProfileImage(photo.uri);
      setPendingPhoto(photo.base64);
    } catch {
      setError('Could not open that photo. Please try another.');
    }
  };

  const onSave = async ({ name }: { name: string }) => {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      // New photos go to Cloudinary first; the profile stores its https address.
      const imageUrl = pendingPhoto
        ? await uploadImage(pendingPhoto, 'profiles')
        : profileImage && profileImage.startsWith('http')
          ? profileImage
          : null;
      const { user: updated } = await authApi.updateMe({ name: name.trim(), profileImage: imageUrl });
      setPendingPhoto(null);
      setProfileImage(updated.profileImage);
      setUser(updated);
      setSaved(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save your profile.');
    } finally {
      setSaving(false);
    }
  };

  const onDeleteAccount = async () => {
    if (!deletePassword) return;
    setDeleting(true);
    setError(null);
    try {
      await authApi.deleteAccount(deletePassword);
      await logout();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete your account.');
      setConfirmDelete(false);
    } finally {
      setDeleting(false);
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
          {error ? <ErrorBanner message={error} /> : null}
          {saved ? <SuccessBanner message="Profile updated." /> : null}

          <Card className="items-center py-6">
            <Avatar
              name={user?.name ?? 'You'}
              initials={user?.initials}
              imageUrl={profileImage}
              seed={user?.id ?? 0}
              size="lg"
            />
            <View className="mt-4 w-52 gap-2">
              <Button label="Choose a photo" variant="outline" size="sm" onPress={pickImage} />
              {profileImage ? (
                <Button
                  label="Use my initials"
                  variant="ghost"
                  size="sm"
                  onPress={() => {
                    setProfileImage(null);
                    setPendingPhoto(null);
                  }}
                />
              ) : null}
            </View>
            <Text variant="caption" className="mt-3 text-center">
              Without a photo, your initials are used as your avatar.
            </Text>
          </Card>

          <Controller
            control={control}
            name="name"
            rules={nameRules}
            render={({ field: { onChange, onBlur, value } }) => (
              <Input
                label="Full name"
                value={value}
                onChangeText={onChange}
                onBlur={onBlur}
                error={errors.name?.message}
                required
              />
            )}
          />

          <Input
            label="Email"
            value={user?.email ?? ''}
            editable={false}
            hint="Your email address cannot be changed."
          />
          <Input
            label="Mobile number"
            value={user?.phone ?? 'Not added yet'}
            editable={false}
            hint="Change it from Profile → Mobile number."
          />

          <Button label="Save changes" onPress={handleSubmit(onSave)} loading={saving} size="lg" />

          <View className="mt-8 border-t border-ink-200 pt-6 dark:border-ink-800">
            <Text variant="heading" className="mb-1">
              Delete account
            </Text>
            <Text variant="caption" className="mb-3 leading-4">
              Your account and personal details are removed. Items you added stay in their groups so
              the history makes sense for the people you shared with.
            </Text>
            <Input
              label="Your password"
              placeholder="Enter your password to confirm"
              value={deletePassword}
              onChangeText={setDeletePassword}
              secure
              autoCapitalize="none"
              autoComplete="current-password"
              textContentType="password"
            />
            <Button
              label="Delete my account"
              variant="danger"
              className="mt-3"
              disabled={deletePassword.length === 0}
              onPress={() => setConfirmDelete(true)}
            />
          </View>

          <Button label="Back" variant="ghost" onPress={() => navigation.goBack()} />
        </View>

        <ConfirmDialog
          visible={confirmDelete}
          title="Delete your account?"
          message="This cannot be undone. You will be signed out of every device."
          confirmLabel="Delete account"
          destructive
          loading={deleting}
          onConfirm={onDeleteAccount}
          onCancel={() => setConfirmDelete(false)}
        />
      </ScrollView>
    </KeyboardSafe>
  );
}
