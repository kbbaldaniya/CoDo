import { useEffect, useId, useRef } from 'react';
import { Animated, Easing, View } from 'react-native';
import { useColorScheme } from 'nativewind';
import Svg, { Circle, Defs, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

/**
 * The CoDo mark ("Duo"): two people above a tick - Collaborate + Do.
 * Drawn in code so it stays sharp at any size and can animate in:
 * the tile pops, the two people drop in one after the other, and the tick
 * draws itself from left to right.
 *
 * Same artwork as assets/brand/logo.svg (light) and logo-dark.svg (dark).
 */
interface Props {
  size?: number;
  /** 'auto' follows the app theme. */
  variant?: 'light' | 'dark' | 'auto';
  /** Play the entrance animation once on mount. */
  animate?: boolean;
  /** Delay before the animation starts, in ms. */
  delay?: number;
}

const TICK = 'M27 55 44 71 74 45';

export function BrandMark({ size = 56, variant = 'auto', animate = false, delay = 0 }: Props) {
  const scheme = useColorScheme().colorScheme;
  const dark = variant === 'dark' || (variant === 'auto' && scheme === 'dark');
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const id = (name: string) => `${name}${uid}`;

  const tile = useRef(new Animated.Value(animate ? 0 : 1)).current;
  const headA = useRef(new Animated.Value(animate ? 0 : 1)).current;
  const headB = useRef(new Animated.Value(animate ? 0 : 1)).current;
  const tick = useRef(new Animated.Value(animate ? 0 : 1)).current;

  useEffect(() => {
    if (!animate) return;
    const pop = (value: Animated.Value, at: number) =>
      Animated.sequence([
        Animated.delay(at),
        Animated.spring(value, { toValue: 1, damping: 11, stiffness: 160, useNativeDriver: true }),
      ]);
    const draw = Animated.sequence([
      Animated.delay(delay + 620),
      Animated.timing(tick, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        // Animates a width, which the native driver can't do.
        useNativeDriver: false,
      }),
    ]);
    const run = Animated.parallel([pop(tile, delay), pop(headA, delay + 260), pop(headB, delay + 400), draw]);
    run.start();
    return () => run.stop();
  }, [animate, delay, tile, headA, headB, tick]);

  const layer = { position: 'absolute' as const, top: 0, left: 0, width: size, height: size };
  const drop = (value: Animated.Value) => ({
    opacity: value,
    transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [-size * 0.14, 0] }) }],
  });

  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityRole="image"
      accessibilityLabel="CoDo logo"
    >
      {/* Tile */}
      <Animated.View
        style={[
          layer,
          {
            opacity: tile,
            transform: [{ scale: tile.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
          },
        ]}
      >
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id={id('bg')} x1="0" y1="0" x2="1" y2="1">
              {(dark
                ? [
                    ['0', '#3B3360'],
                    ['1', '#1E1A33'],
                  ]
                : [
                    ['0', '#A28EFF'],
                    ['0.55', '#7A62F0'],
                    ['1', '#5636D6'],
                  ]
              ).map(([offset, color]) => (
                <Stop key={offset} offset={offset} stopColor={color} />
              ))}
            </LinearGradient>
            <RadialGradient id={id('hl')} cx="0.25" cy="0.15" r="0.8">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.28} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect width={100} height={100} rx={24} fill={`url(#${id('bg')})`} />
          {dark ? (
            <Rect
              x={0.75}
              y={0.75}
              width={98.5}
              height={98.5}
              rx={23.4}
              fill="none"
              stroke="#A28EFF"
              strokeOpacity={0.35}
              strokeWidth={1.5}
            />
          ) : (
            <Rect width={100} height={100} rx={24} fill={`url(#${id('hl')})`} />
          )}
        </Svg>
      </Animated.View>

      {/* Person 1 ("Co") */}
      <Animated.View style={[layer, drop(headA)]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Circle cx={37} cy={33} r={8} fill={dark ? '#B8A8FF' : '#FFFFFF'} />
        </Svg>
      </Animated.View>

      {/* Person 2 ("Do") */}
      <Animated.View style={[layer, drop(headB)]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Defs>
            <LinearGradient id={id('pc')} x1="0" y1="1" x2="1" y2="0">
              <Stop offset="0" stopColor="#FFD2B5" />
              <Stop offset="1" stopColor="#FF9466" />
            </LinearGradient>
          </Defs>
          <Circle cx={63} cy={33} r={8} fill={`url(#${id('pc')})`} />
        </Svg>
      </Animated.View>

      {/* Tick, revealed left to right */}
      <Animated.View
        style={[
          layer,
          {
            overflow: 'hidden',
            width: tick.interpolate({ inputRange: [0, 1], outputRange: [size * 0.2, size] }),
            opacity: tick.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 1, 1] }),
          },
        ]}
      >
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Path
            d={TICK}
            fill="none"
            stroke="#FFFFFF"
            strokeWidth={10}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      </Animated.View>
    </View>
  );
}
