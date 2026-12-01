import { KeyboardAvoidingView, Platform } from 'react-native';
import type { ReactNode } from 'react';

/**
 * Wrap a form screen's ScrollView in this so the on-screen keyboard never
 * hides the field being typed in or the save button below it.
 */
export function KeyboardSafe({ children }: { children: ReactNode }) {
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
      className="flex-1 bg-ink-50 dark:bg-ink-950"
    >
      {children}
    </KeyboardAvoidingView>
  );
}
