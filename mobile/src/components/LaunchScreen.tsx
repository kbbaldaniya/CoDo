import { useEffect, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import { Text } from './ui/Text';
import { BrandMark } from './brand/BrandMark';
import { TaskWall } from './brand/TaskWall';

/**
 * Brand assets (app icon, splash, web icons) live in assets/ and are
 * rendered from the vector sources in assets/brand/ (logo.svg,
 * logo-dark.svg, icon.svg, icon-dark.svg). In the app the mark is drawn by
 * <BrandMark />.
 */
export const TAGLINE = 'Shared tasks, done together';

/** How long the entrance animation needs before the screen may fade out. */
export const LAUNCH_ANIMATION_MS = 2100;

/**
 * The branded screen shown while the app starts: a moving wall of task
 * cards behind the animated logo, then the name and slogan rise in. It
 * fades out once the app is ready.
 */
export function LaunchScreen({
  hide,
  onHidden,
  onShown,
}: {
  hide: boolean;
  onHidden: () => void;
  onShown: () => void;
}) {
  const opacity = useRef(new Animated.Value(1)).current;
  const name = useRef(new Animated.Value(0)).current;
  const slogan = useRef(new Animated.Value(0)).current;
  const onHiddenRef = useRef(onHidden);
  onHiddenRef.current = onHidden;

  // Name, then slogan, rise in after the logo has drawn itself.
  useEffect(() => {
    const rise = (value: Animated.Value, at: number) =>
      Animated.sequence([
        Animated.delay(at),
        Animated.timing(value, {
          toValue: 1,
          duration: 480,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]);
    const run = Animated.parallel([rise(name, 900), rise(slogan, 1180)]);
    run.start();
    return () => run.stop();
  }, [name, slogan]);

  useEffect(() => {
    if (!hide) return;
    Animated.timing(opacity, {
      toValue: 0,
      duration: 380,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start(({ finished }) => finished && onHiddenRef.current());
  }, [hide, opacity]);

  const riseStyle = (value: Animated.Value) => ({
    opacity: value,
    transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [14, 0] }) }],
  });

  return (
    <Animated.View
      pointerEvents={hide ? 'none' : 'auto'}
      style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, opacity }}
    >
      <View onLayout={onShown} className="flex-1 items-center justify-center px-8">
        <TaskWall fade="center" />

        <BrandMark size={112} animate />

        <Animated.View style={[{ alignItems: 'center', marginTop: 22 }, riseStyle(name)]}>
          <Text className="text-[38px] font-bold leading-[44px] text-heading dark:text-white">CoDo</Text>
        </Animated.View>

        <Animated.View style={[{ alignItems: 'center', marginTop: 6 }, riseStyle(slogan)]}>
          <Slogan size={19} />
          <Text variant="body" className="mt-2 text-center">
            {TAGLINE}
          </Text>
        </Animated.View>
      </View>
    </Animated.View>
  );
}

/**
 * "Collaborate and Do" with the two key words in the colours of the two
 * people in the logo: violet for Collaborate, peach for Do.
 */
export function Slogan({ size = 17 }: { size?: number }) {
  return (
    <Text
      accessibilityRole="header"
      className="font-semibold text-ink-600 dark:text-ink-200"
      style={{ fontSize: size, lineHeight: size * 1.3 }}
    >
      <Text
        className="font-bold text-brand-700 dark:text-brand-400"
        style={{ fontSize: size, lineHeight: size * 1.3 }}
      >
        Collaborate
      </Text>
      {' and '}
      <Text
        className="font-bold text-[#E0703C] dark:text-[#FFB995]"
        style={{ fontSize: size, lineHeight: size * 1.3 }}
      >
        Do
      </Text>
    </Text>
  );
}
