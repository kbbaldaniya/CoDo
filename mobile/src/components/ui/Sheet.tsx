import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Animated,
  Dimensions,
  Easing,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from './Text';

interface Props {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}

const OFFSCREEN = Dimensions.get('window').height;
/** Drag further than this (or flick down) and the sheet closes. */
const CLOSE_DISTANCE = 110;

/**
 * Bottom sheet for pickers, menus and short forms. The background dims in
 * place while the panel slides up; drag the panel down (or tap outside) to
 * close it, the way system sheets behave.
 */
export function Sheet({ visible, title, onClose, children }: Props) {
  const insets = useSafeAreaInsets();
  const [mounted, setMounted] = useState(visible);
  const backdrop = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(OFFSCREEN)).current;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const animateIn = useCallback(() => {
    Animated.parallel([
      Animated.timing(backdrop, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: 0,
        damping: 22,
        stiffness: 220,
        mass: 0.9,
        useNativeDriver: true,
      }),
    ]).start();
  }, [backdrop, translateY]);

  const animateOut = useCallback(
    (done: (result: { finished: boolean }) => void) => {
      Animated.parallel([
        Animated.timing(backdrop, {
          toValue: 0,
          duration: 200,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(translateY, {
          toValue: OFFSCREEN,
          duration: 220,
          easing: Easing.in(Easing.quad),
          useNativeDriver: true,
        }),
      ]).start(done);
    },
    [backdrop, translateY],
  );

  // Opening mounts the modal (animateIn runs from onShow); closing plays the
  // exit animation first and only then removes it.
  useEffect(() => {
    if (visible) {
      // Reopened while still closing: the modal is already up, so just slide back in.
      if (mounted) animateIn();
      else setMounted(true);
    } else if (mounted) {
      // Interrupted exits (reopened mid-way) leave it mounted.
      animateOut(({ finished }) => finished && setMounted(false));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible]);

  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => g.dy > 4 && Math.abs(g.dy) > Math.abs(g.dx),
      onPanResponderMove: (_e, g) => translateY.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_e, g) => {
        if (g.dy > CLOSE_DISTANCE || g.vy > 0.9) {
          onCloseRef.current();
        } else {
          Animated.spring(translateY, {
            toValue: 0,
            damping: 20,
            stiffness: 260,
            useNativeDriver: true,
          }).start();
        }
      },
    }),
  ).current;

  if (!mounted) return null;

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      onShow={() => {
        backdrop.setValue(0);
        translateY.setValue(OFFSCREEN);
        animateIn();
      }}
      onRequestClose={onClose}
    >
      <View className="flex-1">
        {/* dimmed background: fades, never slides */}
        <Animated.View
          style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity: backdrop }}
        >
          <Pressable accessibilityLabel="Close" onPress={onClose} className="flex-1 bg-black/50" />
        </Animated.View>

        {/* keeps inputs and buttons in the sheet above the keyboard */}
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          className="flex-1 justify-end"
          pointerEvents="box-none"
        >
          <Animated.View style={{ transform: [{ translateY }], maxHeight: '85%' }}>
            <View className="rounded-t-3xl bg-white shadow-lg dark:bg-ink-900">
              {/* drag area: the handle and title row */}
              <View {...pan.panHandlers}>
                <View className="items-center pb-1 pt-3">
                  <View className="h-1.5 w-11 rounded-full bg-ink-300 dark:bg-ink-700" />
                </View>
                <View className="flex-row items-center gap-3 px-5 pb-3 pt-3">
                  <Text variant="title" numberOfLines={1} className="flex-1">
                    {title}
                  </Text>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Close"
                    onPress={onClose}
                    hitSlop={12}
                  >
                    <Text className="text-sm font-semibold text-brand-600 dark:text-brand-400">
                      Done
                    </Text>
                  </Pressable>
                </View>
              </View>
              <ScrollView
                className="px-5"
                contentContainerStyle={{ paddingBottom: Math.max(insets.bottom, 16) + 8 }}
                keyboardShouldPersistTaps="handled"
                bounces={false}
              >
                {children}
              </ScrollView>
            </View>
          </Animated.View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

export function SheetOption({
  label,
  description,
  selected,
  onPress,
  leading,
}: {
  label: string;
  description?: string;
  selected?: boolean;
  onPress: () => void;
  leading?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      className={`mb-2 flex-row items-center gap-3 rounded-xl border px-3.5 py-3 ${
        selected
          ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10'
          : 'border-ink-200 bg-white dark:border-ink-800 dark:bg-ink-900'
      }`}
    >
      {leading}
      <View className="flex-1">
        <Text variant="heading" className="text-[15px]" numberOfLines={2}>
          {label}
        </Text>
        {description ? (
          <Text variant="caption" className="mt-0.5" numberOfLines={2}>
            {description}
          </Text>
        ) : null}
      </View>
      {selected ? <Text className="text-brand-600 dark:text-brand-400">{'✓'}</Text> : null}
    </Pressable>
  );
}
