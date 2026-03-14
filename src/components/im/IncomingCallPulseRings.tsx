import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet } from 'react-native';

export function IncomingCallPulseRings() {
  const r1 = useRef(new Animated.Value(0)).current;
  const r2 = useRef(new Animated.Value(0)).current;
  const r3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const pulse = (v: Animated.Value, delay: number) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(v, { toValue: 1, duration: 2000, useNativeDriver: true }),
          Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: true }),
        ])
      );
    const a1 = pulse(r1, 0);
    const a2 = pulse(r2, 500);
    const a3 = pulse(r3, 1000);
    a1.start();
    a2.start();
    a3.start();
    return () => {
      a1.stop();
      a2.stop();
      a3.stop();
    };
  }, [r1, r2, r3]);

  const ring = (v: Animated.Value) => ({
    ...StyleSheet.absoluteFillObject,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.25)',
    opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }),
    transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 2.8] }) }],
  });

  return (
    <>
      <Animated.View style={ring(r1)} pointerEvents="none" />
      <Animated.View style={ring(r2)} pointerEvents="none" />
      <Animated.View style={ring(r3)} pointerEvents="none" />
    </>
  );
}
