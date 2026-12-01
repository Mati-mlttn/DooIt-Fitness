import { View, Text, StyleSheet } from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import React from "react";
import { useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors, withAlpha } from "@/constants/theme";

const EmptyRoutinesState = () => {
  const { t } = useTranslation();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.container}>
      {/* Ilustración con elementos flotantes */}
      <View style={styles.illustrationContainer}>
        {/* Avión de papel */}
        <View style={styles.paperPlane}>
          <Ionicons
            name="paper-plane"
            size={24}
            color="#fff"
            style={styles.paperPlaneIcon}
          />
        </View>

        {/* Tarjetas flotantes */}
        <View style={[styles.floatingCard, styles.card1]}>
          <View style={styles.cardIcon}>
            <Ionicons name="barbell-sharp" size={16} color="#666" />
          </View>
          <View style={styles.cardLines}>
            <View style={styles.cardLine} />
            <View style={[styles.cardLine, styles.cardLineShort]} />
          </View>
        </View>

        <View style={[styles.floatingCard, styles.card2]}>
          <View style={styles.cardIcon}>
            <Ionicons name="fitness-sharp" size={16} color="#666" />
          </View>
          <View style={styles.cardLines}>
            <View style={styles.cardLine} />
            <View style={[styles.cardLine, styles.cardLineShort]} />
          </View>
        </View>

        <View style={[styles.floatingCard, styles.card3]}>
          <View style={styles.cardIcon}>
            <MaterialCommunityIcons name="arm-flex" size={16} color="#666" />
          </View>
          <View style={styles.cardLines}>
            <View style={styles.cardLine} />
            <View style={[styles.cardLine, styles.cardLineShort]} />
          </View>
        </View>
      </View>

      {/* Texto */}
      <Text style={styles.subtitle}>{t("EmptyRoutinesState.subtitle")}</Text>
    </View>
  );
};

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: "transparent",
      paddingHorizontal: 24,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 50,
    },
    illustrationContainer: {
      height: 200,
      width: 300,
      marginBottom: 50,
      position: "relative",
      alignItems: "center",
      justifyContent: "center",
    },
    paperPlane: {
      position: "absolute",
      top: 20,
      left: 40,
      zIndex: 10,
      transform: [{ rotate: "15deg" }],
    },
    paperPlaneIcon: {
      textShadowColor: withAlpha(c.shadow, 0.5),
      textShadowOffset: { width: 0, height: 3 },
      textShadowRadius: 1,
    },
    dottedLine: {
      position: "absolute",
      top: 45,
      left: 70,
      width: 150,
      height: 2,
      borderTopWidth: 2,
      borderTopColor: "#adadaf",
      borderStyle: "dotted",
      transform: [{ rotate: "25deg" }],
    },
    floatingCard: {
      position: "absolute",
      width: 140,
      height: 40,
      backgroundColor: "#2a2a2a",
      borderRadius: 20,
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 12,
      borderWidth: 1,
      borderColor: "#333",
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.3,
      shadowRadius: 4,
      elevation: 3,
    },
    card1: {
      top: 30,
      right: 20,
      transform: [{ rotate: "5deg" }],
    },
    card2: {
      top: 80,
      left: 20,
      transform: [{ rotate: "-8deg" }],
    },
    card3: {
      bottom: 30,
      right: 30,
      transform: [{ rotate: "3deg" }],
    },
    cardIcon: {
      width: 24,
      height: 24,
      backgroundColor: "#333",
      borderRadius: 6,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 8,
    },
    cardLines: {
      flex: 1,
    },
    cardLine: {
      height: 3,
      backgroundColor: "#444",
      borderRadius: 2,
      marginBottom: 3,
    },
    cardLineShort: {
      width: "70%",
      marginBottom: 0,
    },
    title: {
      fontSize: 24,
      fontFamily: "Manrope-Bold",
      color: "#fff",
      marginBottom: 8,
      textAlign: "center",
    },
    subtitle: {
      fontSize: 16,
      color: c.textTertiary,
      textAlign: "center",
      marginBottom: 40,
      lineHeight: 24,
      maxWidth: 280,
      fontFamily: "Manrope-Regular",
    },
    createButton: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "#007AFF",
      paddingHorizontal: 24,
      paddingVertical: 12,
      borderRadius: 24,
      shadowColor: "#007AFF",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.3,
      shadowRadius: 4,
      elevation: 2,
    },
    createButtonText: {
      color: "#fff",
      fontSize: 16,
      fontFamily: "Suisse Int'l Bold",
      marginLeft: 8,
    },
  });

export default EmptyRoutinesState;
