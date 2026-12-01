import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '../../components/ui/Text';
import { BrandMark } from '../../components/brand/BrandMark';
import { TaskWall } from '../../components/brand/TaskWall';
import { Slogan } from '../../components/LaunchScreen';
import { useResponsive } from '../../hooks/useResponsive';

interface Props {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}

/**
 * Shared chrome for the sign-in screens: the moving task wall behind, the
 * brand (logo, name, "Collaborate and Do") on top, then the form - centred
 * and capped on tablets.
 */
export function AuthLayout({ title, subtitle, children, footer }: Props) {
  const { gutter } = useResponsive();

  return (
    <View className="flex-1 bg-ink-50 dark:bg-ink-950">
      <TaskWall fade="bottom" />
      <SafeAreaView className="flex-1">
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1"
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="flex-grow justify-center py-10"
            showsVerticalScrollIndicator={false}
          >
            <View className={`w-full max-w-md self-center ${gutter}`}>
              {/* Near-solid card over the moving wall, so everything stays readable. */}
              <View className="rounded-[28px] border border-ink-200 bg-ink-50/95 p-5 dark:border-ink-800 dark:bg-ink-950/95">
                <View className="mb-7 flex-row items-center gap-3">
                  <BrandMark size={52} animate />
                  <View>
                    <Text className="text-[22px] font-bold leading-[26px] text-heading dark:text-white">
                      CoDo
                    </Text>
                    <Slogan size={14} />
                  </View>
                </View>

                <View className="mb-7">
                  <Text variant="display">{title}</Text>
                  <Text variant="body" className="mt-1.5 leading-5">
                    {subtitle}
                  </Text>
                </View>

                {children}

                {footer ? <View className="mt-6 items-center">{footer}</View> : null}
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}
