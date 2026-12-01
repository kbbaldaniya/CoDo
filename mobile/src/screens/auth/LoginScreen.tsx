import { useEffect, useState } from 'react';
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
import { emailRules, signInPasswordRules } from '../../utils/validation';
import type { RootScreenProps } from '../../navigation/types';

interface FormValues {
  email: string;
  password: string;
}

/** Sign in with email and password. */
export function LoginScreen({ navigation }: RootScreenProps<'Login'>) {
  const sessionMessage = useAuthStore((state) => state.sessionMessage);
  const clearSessionMessage = useAuthStore((state) => state.clearSessionMessage);
  const signedIn = useAuthStore((state) => state.signedIn);

  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<FormValues>({ defaultValues: { email: '', password: '' } });

  useEffect(() => {
    if (sessionMessage) setFormError(sessionMessage);
    return () => clearSessionMessage();
  }, [sessionMessage, clearSessionMessage]);

  const onSubmit = async (values: FormValues) => {
    setSubmitting(true);
    setFormError(null);
    try {
      const { user } = await authApi.login(values.email, values.password);
      await signedIn(user);
    } catch (err) {
      setFormError(
        err instanceof ApiError ? err.message : 'Something went wrong. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to see your groups and tasks."
      footer={
        <View className="flex-row items-center gap-1">
          <Text variant="caption">New to CoDo?</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => navigation.navigate('Register')}
            hitSlop={8}
          >
            <Text className="text-[13px] font-semibold text-brand-600 dark:text-brand-400">
              Create an account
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
              autoCorrect={false}
              autoComplete="email"
              textContentType="username"
              keyboardType="email-address"
              returnKeyType="next"
              error={errors.email?.message}
              autoFocus
              required
            />
          )}
        />

        <Controller
          control={control}
          name="password"
          rules={signInPasswordRules}
          render={({ field: { onChange, onBlur, value } }) => (
            <Input
              label="Password"
              placeholder="Your password"
              value={value}
              onChangeText={onChange}
              onBlur={onBlur}
              secure
              autoCapitalize="none"
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={() => void handleSubmit(onSubmit)()}
              error={errors.password?.message}
              required
            />
          )}
        />

        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('ForgotPassword', { email: getValues('email') })}
          hitSlop={8}
          className="self-end"
        >
          <Text className="text-[13px] font-semibold text-brand-600 dark:text-brand-400">
            Forgot password?
          </Text>
        </Pressable>

        <Button label="Sign in" onPress={handleSubmit(onSubmit)} loading={submitting} size="lg" />
      </View>
    </AuthLayout>
  );
}
