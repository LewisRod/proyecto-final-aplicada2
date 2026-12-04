import React, { useEffect, useRef } from "react";
import { View, StyleSheet, ScrollView, Animated } from "react-native";
import { theme } from "../../constants/Theme.js";
import { SafeAreaView } from "react-native-safe-area-context";

function SkeletonBlock({ style }) {
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.9,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return <Animated.View style={[styles.block, style, { opacity }]} />;
}

export default function CarDetailsSkeleton() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <SkeletonBlock style={styles.backIcon} />
          <SkeletonBlock style={styles.backText} />
        </View>
        <SkeletonBlock style={styles.favoritePill} />
      </View>
      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.sliderWrapper}>
          <SkeletonBlock style={styles.sliderBox} />
          <SkeletonBlock style={styles.statusBadgeSk} />
          <SkeletonBlock style={styles.counterBadgeSk} />
          <SkeletonBlock style={[styles.navBtnSk, styles.prevBtnSk]} />
          <SkeletonBlock style={[styles.navBtnSk, styles.nextBtnSk]} />
          <View style={styles.dotsRowSk}>
            <SkeletonBlock style={styles.activeDotSk} />
            <SkeletonBlock style={styles.dotSk} />
            <SkeletonBlock style={styles.dotSk} />
          </View>
        </View>
        <View style={styles.titleSection}>
          <View style={styles.metaRow}>
            <SkeletonBlock style={styles.categorySk} />
            <SkeletonBlock style={styles.plateSk} />
          </View>
          <SkeletonBlock style={styles.titleSk} />
        </View>
        <View style={styles.specsCard}>
          <View style={styles.specsHeader}>
            <SkeletonBlock style={styles.specsTitleSk} />
            <SkeletonBlock style={styles.specsSubtitleSk} />
          </View>
          <View style={styles.specsGrid}>
            {[0, 1, 2, 3].map((item) => (
              <View key={item} style={styles.specItem}>
                <View style={styles.specLabelRow}>
                  <SkeletonBlock style={styles.specIconSk} />
                  <SkeletonBlock style={styles.specLabelSk} />
                </View>
                <SkeletonBlock style={styles.specValueSk} />
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
      <View style={styles.footer}>
        <View style={styles.footerLeft}>
          <SkeletonBlock style={styles.rateLabelSk} />
          <SkeletonBlock style={styles.ratePriceSk} />
        </View>
        <SkeletonBlock style={styles.reserveBtnSk} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  block: {
    backgroundColor: theme.colors.secondary,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: theme.spacing[5],
    paddingVertical: theme.spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: theme.spacing[2],
  },
  backIcon: {
    width: 20,
    height: 20,
    borderRadius: theme.radius.sm,
  },
  backText: {
    width: 110,
    height: 14,
    borderRadius: theme.radius.full,
  },
  favoritePill: {
    width: 84,
    height: 32,
    borderRadius: theme.radius.full,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: theme.spacing[5],
    paddingBottom: theme.spacing[10],
  },
  sliderWrapper: {
    width: "100%",
    height: 230,
    borderRadius: theme.radius["3xl"],
    overflow: "hidden",
    position: "relative",
  },
  sliderBox: {
    width: "100%",
    height: "100%",
  },
  statusBadgeSk: {
    position: "absolute",
    top: theme.spacing[3],
    left: theme.spacing[3],
    width: 86,
    height: 26,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.border,
  },
  counterBadgeSk: {
    position: "absolute",
    top: theme.spacing[3],
    right: theme.spacing[3],
    width: 46,
    height: 24,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.border,
  },
  navBtnSk: {
    position: "absolute",
    top: "50%",
    marginTop: -18,
    width: 36,
    height: 36,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.border,
  },
  prevBtnSk: {
    left: theme.spacing[3],
  },
  nextBtnSk: {
    right: theme.spacing[3],
  },
  dotsRowSk: {
    position: "absolute",
    bottom: theme.spacing[3],
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  activeDotSk: {
    width: 18,
    height: 6,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.border,
  },
  dotSk: {
    width: 6,
    height: 6,
    borderRadius: theme.radius.full,
    backgroundColor: theme.colors.border,
  },
  titleSection: {
    marginTop: theme.spacing[5],
    marginBottom: theme.spacing[5],
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: theme.spacing[2],
  },
  categorySk: {
    width: 115,
    height: 13,
    borderRadius: theme.radius.full,
  },
  plateSk: {
    width: 78,
    height: 24,
    borderRadius: theme.radius.full,
  },
  titleSk: {
    width: "75%",
    height: 28,
    borderRadius: theme.radius.md,
  },
  specsCard: {
    backgroundColor: theme.colors.card,
    borderRadius: theme.radius["3xl"],
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing[5],
  },
  specsHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: theme.spacing[4],
  },
  specsTitleSk: {
    width: 120,
    height: 18,
    borderRadius: theme.radius.md,
  },
  specsSubtitleSk: {
    width: 74,
    height: 13,
    borderRadius: theme.radius.full,
  },
  specsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: theme.spacing[3],
  },
  specItem: {
    width: "48%",
    backgroundColor: theme.colors.mutedBg50,
    borderRadius: theme.radius.xl,
    padding: theme.spacing[3],
  },
  specLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: theme.spacing[2],
  },
  specIconSk: {
    width: 15,
    height: 15,
    borderRadius: theme.radius.sm,
  },
  specLabelSk: {
    width: 68,
    height: 10,
    borderRadius: theme.radius.full,
  },
  specValueSk: {
    width: "70%",
    height: 15,
    borderRadius: theme.radius.sm,
    marginLeft: 21,
  },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: theme.spacing[5],
    paddingVertical: theme.spacing[4],
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  footerLeft: {
    gap: 6,
  },
  rateLabelSk: {
    width: 48,
    height: 10,
    borderRadius: theme.radius.full,
  },
  ratePriceSk: {
    width: 125,
    height: 22,
    borderRadius: theme.radius.md,
  },
  reserveBtnSk: {
    width: 145,
    height: 44,
    borderRadius: theme.radius.full,
  },
});