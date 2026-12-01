import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Text } from '../../components/ui/Text';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { ErrorBanner, SuccessBanner } from '../../components/ui/States';
import { KeyboardSafe } from '../../components/ui/KeyboardSafe';
import { useAuthStore } from '../../store/authStore';
import { ApiError } from '../../api/client';
import * as authApi from '../../api/auth.api';
import { looksLikePhone } from '../../utils/validation';
import type { RootScreenProps } from '../../navigation/types';

/**
 * Add, change or remove the mobile number. It is kept privately on the
 * profile; sign-in uses email, so no text message is needed.
 */
export function ChangePhoneScreen({ navigation }: RootScreenProps<'ChangePhone'>) {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);

  const [phone, setPhone] = useState(user?.phone ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const save = async (value: string | null) => {
    if (value && !looksLikePhone(value)) {
      setError('Enter a valid mobile number.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const { user: updated } = await authApi.updatePhone(value);
      setUser(updated);
      setDone(updated.phone ? `Your mobile number is now ${updated.phone}.` : 'Mobile number removed.');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save the number.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardSafe>
      <ScrollView contentContainerClassName="p-4 pb-10 md:px-6" keyboardShouldPersistTaps="handled">
        <View className="w-full max-w-md gap-4 self-center">
          {error ? <ErrorBanner message={error} /> : null}

          {done ? (
            <>
              <SuccessBanner message={done} />
              <Button label="Done" size="lg" onPress={() => navigation.goBack()} />
            </>
          ) : (
            <>
              <Card>
                <Text variant="label">Current number</Text>
                <Text variant="heading" className="mt-0.5">
                  {user?.phone ?? 'Not added yet'}
                </Text>
              </Card>

              <Input
                label={user?.phone ? 'New mobile number' : 'Mobile number'}
                placeholder="98765 43210"
                hint="Kept private on your profile; other members can't see it."
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
                autoComplete="tel"
                textContentType="telephoneNumber"
                maxLength={20}
                autoFocus
              />
              <Button
                label="Save number"
                size="lg"
                loading={busy}
                disabled={!phone.trim()}
                onPress={() => void save(phone.trim())}
              />
              {user?.phone ? (
                <Button
                  label="Remove my number"
                  variant="ghost"
                  disabled={busy}
                  onPress={() => void save(null)}
                />
              ) : null}
            </>
          )}
        </View>
      </ScrollView>
    </KeyboardSafe>
  );
}
