
import React, { useEffect, useRef } from "react";
import {
  Animated,
  StyleSheet,
  View,
} from "react-native";
import { theme } from "../../constants/Theme";

const { colors, radius, spacing, shadows } = theme;

function SkeletonBlock({ style }) {
  const opacity = useRef(new Animated.Value(0.35)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.8,
          duration: 700,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.35,
          duration: 700,
          useNativeDriver: true,
        }),
      ])
    );

    animation.start();

    return () => animation.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        styles.skeleton,
        style,
        { opacity },
      ]}
    />
  );
}

export default function AppCardCarSkeleton() {
  return (
    <View style={styles.card}>
      <View style={styles.imageWrap}>
        <SkeletonBlock style={styles.image} />

        <SkeletonBlock style={styles.statusBadge} />
        <SkeletonBlock style={styles.favoriteBadge} />
      </View>

      <View style={styles.body}>
        <SkeletonBlock style={styles.category} />
        <SkeletonBlock style={styles.name} />
        <SkeletonBlock style={styles.subtitle} />
      </View>

      <View style={styles.footer}>
        <View style={styles.specs}>
          <SkeletonBlock style={styles.spec} />
          <SkeletonBlock style={styles.spec} />
          <SkeletonBlock style={styles.spec} />
        </View>

        <View style={styles.priceRow}>
          <View style={styles.priceInfo}>
            <SkeletonBlock style={styles.priceLabel} />
            <SkeletonBlock style={styles.price} />
          </View>

          <SkeletonBlock style={styles.viewButton} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    ...shadows.sm,
  },

  skeleton: {
    backgroundColor: colors.secondary,
    borderRadius: radius.sm,
  },

  imageWrap: {
    height: 192,
    width: "100%",
    backgroundColor: colors.secondary,
    position: "relative",
    overflow: "hidden",
  },

  image: {
    width: "100%",
    height: "100%",
    borderRadius: 0,
  },

  statusBadge: {
    position: "absolute",
    top: spacing[3],
    left: spacing[3],
    width: 95,
    height: 25,
    borderRadius: radius.full,
  },

  favoriteBadge: {
    position: "absolute",
    top: spacing[3],
    right: spacing[3],
    width: 32,
    height: 32,
    borderRadius: 16,
  },

  body: {
    paddingHorizontal: spacing[4],
    paddingTop: spacing[3],
    paddingBottom: spacing[2],
    gap: spacing[2],
  },

  category: {
    width: 110,
    height: 11,
  },

  name: {
    width: "75%",
    height: 21,
  },

  subtitle: {
    width: "45%",
    height: 12,
  },

  footer: {
    paddingHorizontal: spacing[4],
    paddingTop: spacing[1],
    paddingBottom: spacing[4],
    gap: spacing[3],
  },

  specs: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing[3],
  },

  spec: {
    width: 85,
    height: 13,
  },

  priceRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: spacing[3],
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing[3],
  },

  priceInfo: {
    gap: 5,
  },

  priceLabel: {
    width: 40,
    height: 9,
  },

  price: {
    width: 90,
    height: 23,
  },

  viewButton: {
    width: 125,
    height: 36,
    borderRadius: radius.full,
  },
});
