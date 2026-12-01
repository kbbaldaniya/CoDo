import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import { useColorScheme } from 'nativewind';
import Svg, { Defs, Ellipse, LinearGradient, RadialGradient, Rect, Stop } from 'react-native-svg';

/**
 * Netflix-style moving background for the launch and sign-in screens: a
 * tilted wall of task cards drifting slowly sideways (rows alternate
 * direction), faded into the page colour so content on top stays readable.
 * Respects "Reduce motion".
 */

const TASKS = [
  'Buy milk · 2 L',
  'Pay electricity bill',
  'Fix kitchen tap',
  'Book movie tickets',
  'Pick up the kids',
  'Water the plants',
  'Team stand-up notes',
  'Plan weekend trip',
  'Order groceries',
  'Clean the balcony',
  'Renew car insurance',
  'Send the invoice',
  'Bake birthday cake',
  'Call the plumber',
  'Fold the laundry',
  'Update the slides',
  'Gym at 7 pm',
  'Rent transfer',
];

const AVATARS = ['#7057D9', '#FF9466', '#3FBF8A', '#397CB6', '#B85D83', '#F5A142'];
const CARD_W = 168;
const CARD_H = 54;
const GAP = 12;
const PER_ROW = 9;
const ROW_W = PER_ROW * (CARD_W + GAP);
const ROWS = 18;

interface Theme {
  page: string;
  card: string;
  border: string;
  text: string;
  bar: string;
}

const LIGHT: Theme = {
  page: '#FAF9FD',
  card: '#FFFFFF',
  border: '#EEEAF5',
  text: '#443E59',
  bar: '#EEEAF5',
};
const DARK: Theme = {
  page: '#211E32',
  card: '#2D2941',
  border: '#373149',
  text: '#D8D3E8',
  bar: '#373149',
};

const TaskChip = memo(function TaskChip({
  title,
  done,
  avatar,
  theme,
}: {
  title: string;
  done: boolean;
  avatar: string;
  theme: Theme;
}) {
  return (
    <View
      style={{
        width: CARD_W,
        height: CARD_H,
        marginRight: GAP,
        borderRadius: 16,
        backgroundColor: theme.card,
        borderWidth: 1,
        borderColor: theme.border,
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        gap: 9,
      }}
    >
      <View
        style={{
          width: 10,
          height: 10,
          borderRadius: 5,
          backgroundColor: done ? '#3FBF8A' : '#F5A142',
        }}
      />
      <Text
        numberOfLines={1}
        style={{
          flex: 1,
          fontSize: 12.5,
          fontFamily: 'Inter_500Medium',
          color: theme.text,
          textDecorationLine: done ? 'line-through' : 'none',
          opacity: done ? 0.6 : 1,
        }}
      >
        {title}
      </Text>
      <View style={{ width: 20, height: 20, borderRadius: 10, backgroundColor: avatar }} />
    </View>
  );
});

function Row({ index, theme, still }: { index: number; theme: Theme; still: boolean }) {
  const shift = useRef(new Animated.Value(0)).current;
  const leftward = index % 2 === 0;
  // Rows move at slightly different speeds for depth.
  const duration = 52000 + (index % 3) * 9000;

  useEffect(() => {
    if (still) return;
    const loop = Animated.loop(
      Animated.timing(shift, {
        toValue: 1,
        duration,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [shift, duration, still]);

  const cards = useMemo(() => {
    const list = Array.from({ length: PER_ROW }, (_, i) => {
      const n = index * 5 + i * 3;
      return {
        key: i,
        title: TASKS[n % TASKS.length]!,
        done: (n + index) % 3 === 0,
        avatar: AVATARS[(n + i) % AVATARS.length]!,
      };
    });
    // Two copies side by side so the loop is seamless.
    return [...list, ...list.map((card) => ({ ...card, key: card.key + PER_ROW }))];
  }, [index]);

  const translateX = shift.interpolate({
    inputRange: [0, 1],
    outputRange: leftward ? [0, -ROW_W] : [-ROW_W, 0],
  });

  return (
    <Animated.View
      style={{
        flexDirection: 'row',
        marginBottom: GAP,
        // Stagger rows so cards don't line up in columns.
        marginLeft: -(index % 3) * 60,
        transform: [{ translateX }],
      }}
    >
      {cards.map((card) => (
        <TaskChip
          key={card.key}
          title={card.title}
          done={card.done}
          avatar={card.avatar}
          theme={theme}
        />
      ))}
    </Animated.View>
  );
}

export function TaskWall({ fade = 'center' }: { fade?: 'center' | 'bottom' }) {
  const dark = useColorScheme().colorScheme === 'dark';
  const theme = dark ? DARK : LIGHT;
  const [still, setStill] = useState(false);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => alive && setStill(reduce))
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => {
      alive = false;
      sub.remove();
    };
  }, []);

  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { overflow: 'hidden', backgroundColor: theme.page }]}
    >
      {/* The tilted wall */}
      <View
        style={{
          position: 'absolute',
          top: -220,
          left: -260,
          width: ROW_W * 2,
          transform: [{ rotate: '-12deg' }],
          opacity: dark ? 0.75 : 0.9,
        }}
      >
        {Array.from({ length: ROWS }, (_, i) => (
          <Row key={i} index={i} theme={theme} still={still} />
        ))}
      </View>

      {/* Fade into the page so the content on top is readable */}
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          {/* Fractions (bounding-box units) work the same on phones and web. */}
          <LinearGradient id="taskwall-fade" x1="0" y1="0" x2="0" y2="1">
            {(fade === 'center'
              ? [
                  ['0', 0.3],
                  ['1', 0.55],
                ]
              : [
                  ['0', 0.15],
                  ['0.5', 0.45],
                  ['1', 0.8],
                ]
            ).map(([offset, alpha]) => (
              <Stop
                key={offset}
                offset={String(offset)}
                stopColor={theme.page}
                stopOpacity={Number(alpha)}
              />
            ))}
          </LinearGradient>
          <RadialGradient id="taskwall-glow" cx="0.5" cy="0.5" r="0.5">
            <Stop offset="0" stopColor={theme.page} stopOpacity={0.98} />
            <Stop offset="0.6" stopColor={theme.page} stopOpacity={0.92} />
            <Stop offset="1" stopColor={theme.page} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#taskwall-fade)" />
        {/* Soft glow behind centred content (logo, name, slogan). */}
        {fade === 'center' ? (
          <Ellipse cx="50%" cy="52%" rx="78%" ry="30%" fill="url(#taskwall-glow)" />
        ) : null}
      </Svg>
    </View>
  );
}
