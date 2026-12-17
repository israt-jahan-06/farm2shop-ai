import React, { useEffect, useState } from 'react';
import {
  AccessibilityRole,
  Animated,
  Easing,
  Pressable,
  StyleProp,
  View,
  ViewStyle,
} from 'react-native';

export function AnimatedScreenTransition({
  transitionKey,
  children,
  style,
}: {
  transitionKey: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const [opacity] = useState(() => new Animated.Value(0));
  const [translateY] = useState(() => new Animated.Value(10));

  useEffect(() => {
    opacity.setValue(0.15);
    translateY.setValue(10);

    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 210,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 230,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [opacity, translateY, transitionKey]);

  return (
    <Animated.View
      style={[
        { flex: 1, opacity, transform: [{ translateY }] },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
}

export function AnimatedCardEntrance({
  index = 0,
  children,
  style,
}: {
  index?: number;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const [opacity] = useState(() => new Animated.Value(0));
  const [translateY] = useState(() => new Animated.Value(14));
  const [scale] = useState(() => new Animated.Value(0.975));

  useEffect(() => {
    const delay = Math.min(index, 8) * 40;
    const anim = Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 240,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(translateY, {
        toValue: 0,
        duration: 260,
        delay,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        delay,
        damping: 18,
        stiffness: 190,
        mass: 0.85,
        useNativeDriver: true,
      }),
    ]);
    anim.start();
    return () => anim.stop();
  }, [index, opacity, scale, translateY]);

  return (
    <Animated.View
      style={[
        { opacity, transform: [{ translateY }, { scale }] },
        style,
      ]}
    >
      {children}
    </Animated.View>
  );
}

export function AnimatedPressableScale({
  onPress,
  disabled,
  style,
  scaleTo = 0.965,
  children,
  accessibilityLabel,
  accessibilityRole,
}: {
  onPress?: () => void;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  scaleTo?: number;
  children: React.ReactNode;
  accessibilityLabel?: string;
  accessibilityRole?: AccessibilityRole;
}) {
  const [scale] = useState(() => new Animated.Value(1));

  const handlePressIn = () => {
    if (disabled) return;
    Animated.spring(scale, {
      toValue: scaleTo,
      speed: 45,
      bounciness: 5,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scale, {
      toValue: 1,
      speed: 35,
      bounciness: 7,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Pressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
    >
      <Animated.View style={[style, { transform: [{ scale }] }]}>
        {children}
      </Animated.View>
    </Pressable>
  );
}

export function AnimatedWaveBars({
  active,
  color = '#86C19B',
}: {
  active: boolean;
  color?: string;
}) {
  const [bar1] = useState(() => new Animated.Value(0.45));
  const [bar2] = useState(() => new Animated.Value(0.8));
  const [bar3] = useState(() => new Animated.Value(0.55));

  useEffect(() => {
    if (!active) {
      Animated.parallel([
        Animated.timing(bar1, { toValue: 0.45, duration: 180, useNativeDriver: true }),
        Animated.timing(bar2, { toValue: 0.8, duration: 180, useNativeDriver: true }),
        Animated.timing(bar3, { toValue: 0.55, duration: 180, useNativeDriver: true }),
      ]).start();
      return;
    }

    const makeLoop = (val: Animated.Value, min: number, max: number, dur: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(val, {
            toValue: max,
            duration: dur,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
          Animated.timing(val, {
            toValue: min,
            duration: dur,
            easing: Easing.inOut(Easing.sin),
            useNativeDriver: true,
          }),
        ])
      );

    const a1 = makeLoop(bar1, 0.35, 1, 340);
    const a2 = makeLoop(bar2, 0.45, 1.15, 280);
    const a3 = makeLoop(bar3, 0.3, 0.95, 390);
    a1.start();
    a2.start();
    a3.start();

    return () => {
      a1.stop();
      a2.stop();
      a3.stop();
    };
  }, [active, bar1, bar2, bar3]);

  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, height: 36 }}>
      {[bar1, bar2, bar3].map((anim, idx) => (
        <Animated.View
          key={idx}
          style={{
            width: 4,
            height: 30,
            borderRadius: 4,
            backgroundColor: color,
            transform: [{ scaleY: anim }],
          }}
        />
      ))}
    </View>
  );
}
