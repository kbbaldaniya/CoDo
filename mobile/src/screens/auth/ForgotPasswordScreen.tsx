import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { AuthLayout } from './AuthLayout';
import { Input } from '../../components/ui/Input';
import { Button } from '../../components/ui/Button';
import { Text } from '../../components/ui/Text';
import { ErrorBanner, SuccessBanner } from '../../components/ui/States';
import { ApiError } from '../../api/client';
import * as authApi from '../../api/auth.api';
import { emailRules } from '../../utils/validation';
import type { RootScreenProps } from '../../navigation/types';

/** Emails a password-reset link (sent by Firebase, free). */
export function ForgotPasswordScreen({ navigation, route }: RootScreenProps<'ForgotPassword'>) {
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<{ email: string }>({ defaultValues: { email: route.params?.email ?? '' } });

  const onSubmit = async ({ email }: { email: string }) => {
    setSubmitting(true);
    setFormError(null);
    try {
      await authApi.sendPasswordReset(email);
      setSentTo(email.trim());
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your email and we'll send you a link to choose a new password."
      footer={
        <Pressable accessibilityRole="button" onPress={() => navigation.navigate('Login')} hitSlop={8}>
          <Text className="text-[13px] font-semibold text-brand-600 dark:text-brand-400">
            Back to sign in
          </Text>
        </Pressable>
      }
    >
      {formError ? <ErrorBanner message={formError} /> : null}
      {sentTo ? (
        <SuccessBanner
          message={`If an account uses ${sentTo}, a reset link is on its way. Check your spam folder too.`}
        />
      ) : null}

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
              autoComplete="email"
              keyboardType="email-address"
              returnKeyType="send"
              onSubmitEditing={() => void handleSubmit(onSubmit)()}
              error={errors.email?.message}
              autoFocus
              required
            />
          )}
        />
        <Button
          label={sentTo ? 'Send again' : 'Send reset link'}
          onPress={handleSubmit(onSubmit)}
          loading={submitting}
          size="lg"
        />
      </View>
    </AuthLayout>
  );
}
