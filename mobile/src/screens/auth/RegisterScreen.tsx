import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { AuthLayout } from './AuthLayout';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Text } from '../../components/ui/Text';
import { ErrorBanner } from '../../components/ui/States';
import { useAuthStore } from '../../store/authStore';
import { ApiError } from '../../api/client';
import * as authApi from '../../api/auth.api';
import { firebaseConfigured } from '../../firebase/app';
import { emailRules, nameRules, optionalPhoneRules, passwordRules } from '../../utils/validation';
import type { RootScreenProps } from '../../navigation/types';

interface FormValues {
  name: string;
  email: string;
  phone: string;
  password: string;
}

/**
 * Sign-up: name, email, password and an optional mobile number. Invitations
 * already sent to that email show up once the email is confirmed.
 */
export function RegisterScreen({ navigation }: RootScreenProps<'Register'>) {
  const signedIn = useAuthStore((state) => state.signedIn);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<FormValues>({
    mode: 'onTouched',
    defaultValues: { name: '', email: '', phone: '', password: '' },
  });

  const onSubmit = async (values: FormValues) => {
    setSubmitting(true);
    setFormError(null);
    try {
      const { user } = await authApi.register({
        name: values.name.trim(),
        email: values.email.trim(),
        phone: values.phone.trim() || null,
        password: values.password,
      });
      await signedIn(user);
    } catch (err) {
      if (err instanceof ApiError) {
        for (const [field, message] of Object.entries(err.fieldErrors)) {
          if (field === 'name' || field === 'phone' || field === 'email' || field === 'password')
            setError(field, { message });
        }
        setFormError(err.message);
      } else {
        setFormError('Something went wrong. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Create your account"
      subtitle="We'll email you a link to confirm your address."
      footer={
        <View className="flex-row items-center gap-1">
          <Text variant="caption">Already have an account?</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate('Login')}
            hitSlop={8}
          >
            <Text className="text-[13px] font-semibold text-brand-600 dark:text-brand-400">
              Sign in
            </Text>
          </Pressable>
        </View>
      }
    >
      {!firebaseConfigured ? (
        <ErrorBanner message="CoDo isn't connected to Firebase yet. Add your Firebase settings to app.json (see FIREBASE_SETUP.md)." />
      ) : null}
      {formError ? <ErrorBanner message={formError} /> : null}

      <View className="gap-4">
        <Controller
          control={control}
          name="name"
          rules={nameRules}
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Your name"
              placeholder="First and last name"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              autoComplete="name"
              textContentType="name"
              maxLength={100}
              error={errors.name?.message}
              required
            />
          )}
        />

        <Controller
          control={control}
          name="email"
          rules={emailRules}
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Email"
              placeholder="you@example.com"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              autoCapitalize="none"
              autoComplete="email"
              textContentType="username"
              keyboardType="email-address"
              error={errors.email?.message}
              required
            />
          )}
        />

        <Controller
          control={control}
          name="password"
          rules={passwordRules}
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Password"
              placeholder="At least 8 characters"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              secure
              autoCapitalize="none"
              autoComplete="new-password"
              textContentType="newPassword"
              error={errors.password?.message}
              required
            />
          )}
        />

        <Controller
          control={control}
          name="phone"
          rules={optionalPhoneRules}
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Mobile number"
              placeholder="98765 43210"
              hint="Optional. Kept private on your profile."
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              keyboardType="phone-pad"
              autoComplete="tel"
              textContentType="telephoneNumber"
              maxLength={20}
              error={errors.phone?.message}
            />
          )}
        />

        <Button
          label="Create account"
          onPress={handleSubmit(onSubmit)}
          loading={submitting}
          size="lg"
        />
      </View>
    </AuthLayout>
  );
}
