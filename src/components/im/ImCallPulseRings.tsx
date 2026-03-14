import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';

export function ImCallPulseRings() {
  const a1 = useRef(new Animated.Value(0)).current;
  const a2 = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const mk = (v: Animated.Value, d: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(d),
          Animated.timing(v, {
            toValue: 1,
            duration: 1800,
            useNativeDriver: true,
          }),
          Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
        ])
      );
    const x = mk(a1, 0);
    const y = mk(a2, 600);
    x.start();
    y.start();
    return () => {
      x.stop();
      y.stop();
    };
  }, [a1, a2]);
  const ring = (v: Animated.Value) => ({
    ...StyleSheet.absoluteFillObject,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.3)',
    opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 0] }),
    transform: [
      {
        scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 2.2] }),
      },
    ],
  });
  return (
    <>
      <Animated.View style={ring(a1)} pointerEvents="none" />
      <Animated.View style={ring(a2)} pointerEvents="none" />
    </>
  );
}
