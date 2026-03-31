import React, {useEffect, useRef, useMemo} from 'react';
import {View, StyleSheet, Animated, Easing} from 'react-native';

const RIPPLE_COUNT = 3;
const RIPPLE_MAX_SIZE = 120;
const RIPPLE_DURATION = 2400;
const RIPPLE_STAGGER = 800;

const BAR_COUNT = 4;
const BAR_WIDTH = 6;
const BAR_MAX_HEIGHT = 36;
const BAR_MIN_HEIGHT = 10;
const BAR_GAP = 8;
const BAR_DURATION = 600;
const BAR_STAGGER = 150;
const BAR_COLOR = '#F5A623';

const RIPPLE_COLOR = 'rgba(245, 166, 35, 0.35)';

function createRippleAnimation(progress) {
  return Animated.loop(
    Animated.timing(progress, {
      toValue: 1,
      duration: RIPPLE_DURATION,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }),
  );
}

function createBarAnimation(heightAnim) {
  return Animated.loop(
    Animated.sequence([
      Animated.timing(heightAnim, {
        toValue: 1,
        duration: BAR_DURATION,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
      }),
      Animated.timing(heightAnim, {
        toValue: 0,
        duration: BAR_DURATION,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
      }),
    ]),
  );
}

const Ripple = React.memo(({progress}) => {
  const scale = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0.3, 1],
  });

  const opacity = progress.interpolate({
    inputRange: [0, 0.4, 1],
    outputRange: [0.8, 0.4, 0],
  });

  return (
    <Animated.View
      style={[styles.ripple, {transform: [{scale}], opacity}]}
    />
  );
});

const Bar = React.memo(({anim, index}) => {
  const scaleY = anim.interpolate({
    inputRange: [0, 1],
    outputRange: [BAR_MIN_HEIGHT / BAR_MAX_HEIGHT, 1],
  });

  const totalWidth = BAR_COUNT * BAR_WIDTH + (BAR_COUNT - 1) * BAR_GAP;
  const offsetX = index * (BAR_WIDTH + BAR_GAP) - totalWidth / 2 + BAR_WIDTH / 2;

  return (
    <Animated.View
      style={[
        styles.bar,
        {
          transform: [{translateX: offsetX}, {scaleY}],
        },
      ]}
    />
  );
});

const BounceIndicator = ({containerStyle}) => {
  const rippleProgresses = useRef(
    Array.from({length: RIPPLE_COUNT}, () => new Animated.Value(0)),
  ).current;

  const barAnims = useRef(
    Array.from({length: BAR_COUNT}, () => new Animated.Value(0)),
  ).current;

  const rippleDelays = useMemo(
    () => Array.from({length: RIPPLE_COUNT}, (_, i) => i * RIPPLE_STAGGER),
    [],
  );

  useEffect(() => {
    const animations = [];

    rippleProgresses.forEach((progress, i) => {
      const anim = createRippleAnimation(progress);
      const timeout = setTimeout(() => anim.start(), rippleDelays[i]);
      animations.push({anim, timeout});
    });

    barAnims.forEach((anim, i) => {
      const barAnim = createBarAnimation(anim);
      const timeout = setTimeout(() => barAnim.start(), i * BAR_STAGGER);
      animations.push({anim: barAnim, timeout});
    });

    return () => {
      animations.forEach(({anim, timeout}) => {
        clearTimeout(timeout);
        anim.stop();
      });
    };
  }, [rippleProgresses, barAnims, rippleDelays]);

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Loading"
      style={[styles.container, containerStyle]}>
      <View style={styles.rippleContainer}>
        {rippleProgresses.map((progress, i) => (
          <Ripple key={i} progress={progress} />
        ))}
      </View>
      <View style={styles.barContainer}>
        {barAnims.map((anim, i) => (
          <Bar key={i} anim={anim} index={i} />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#000000',
  },
  rippleContainer: {
    position: 'absolute',
    width: RIPPLE_MAX_SIZE,
    height: RIPPLE_MAX_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ripple: {
    position: 'absolute',
    width: RIPPLE_MAX_SIZE,
    height: RIPPLE_MAX_SIZE,
    borderRadius: RIPPLE_MAX_SIZE / 2,
    borderWidth: 2,
    borderColor: RIPPLE_COLOR,
  },
  barContainer: {
    width: 0,
    height: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bar: {
    position: 'absolute',
    width: BAR_WIDTH,
    height: BAR_MAX_HEIGHT,
    borderRadius: BAR_WIDTH / 2,
    backgroundColor: BAR_COLOR,
  },
});

export default React.memo(BounceIndicator);
