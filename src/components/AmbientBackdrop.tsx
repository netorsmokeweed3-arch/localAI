import React from "react";
import { StyleSheet, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { AppTheme, PatternId } from "../theme/themes";

interface AmbientBackdropProps {
  theme: AppTheme;
  pattern?: PatternId;
}

export function AmbientBackdrop({ theme, pattern }: AmbientBackdropProps) {
  const activePattern = pattern ?? theme.defaultPattern;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient
        colors={theme.bgGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <View style={[styles.orbA, { backgroundColor: theme.orbA }]} />
      <View style={[styles.orbB, { backgroundColor: theme.orbB }]} />

      {activePattern === "none" ? null : null}
    </View>
  );
}

const styles = StyleSheet.create({
  orbA: {
    position: "absolute",
    width: 320,
    height: 320,
    borderRadius: 999,
    top: -80,
    right: -70,
  },
  orbB: {
    position: "absolute",
    width: 280,
    height: 280,
    borderRadius: 999,
    bottom: -60,
    left: -80,
  },
});