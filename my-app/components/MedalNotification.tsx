import React, { useEffect } from "react";
import {
  View,
  Text,
  Modal,
  TouchableOpacity,
  Animated,
  Image,
  StyleSheet,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Medal } from "../types/medals";
import { useTranslation } from "react-i18next";
import { LinearGradient } from "expo-linear-gradient";

interface MedalNotificationProps {
  visible: boolean;
  medal: Medal | null;
  onClose: () => void;
}

export default function MedalNotification({
  visible,
  medal,
  onClose,
}: MedalNotificationProps) {
  const { t } = useTranslation();
  const scaleAnim = React.useRef(new Animated.Value(0)).current;
  const rotateAnim = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible && medal) {
      // Animation sequence
      Animated.parallel([
        Animated.spring(scaleAnim, {
          toValue: 1,
          useNativeDriver: true,
          tension: 100,
          friction: 8,
        }),
        Animated.sequence([
          Animated.timing(rotateAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(rotateAnim, {
            toValue: 0,
            duration: 800,
            useNativeDriver: true,
          }),
        ]),
      ]).start();
    } else {
      scaleAnim.setValue(0);
      rotateAnim.setValue(0);
    }
  }, [visible, medal, rotateAnim, scaleAnim]);

  if (!medal) return null;

  const rotation = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  const getTierColor = (tier: string) => {
    switch (tier) {
      case "bronze":
        return "#CD7F32";
      case "silver":
        return "#C0C0C0";
      case "gold":
        return "#FFD700";
      default:
        return "#CD7F32";
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.overlay}>
        <Animated.View
          style={[styles.container, { transform: [{ scale: scaleAnim }] }]}
        >
          <LinearGradient
            colors={["#1a1a1a", "#2a2a2a"]}
            style={styles.gradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            {/* Header with trophy */}
            <View style={styles.header}>
              <Ionicons
                name="trophy"
                size={40}
                color={getTierColor(medal.tier)}
              />
              <Text style={styles.title}>{t("medals.unlocked")}!</Text>
            </View>

            {/* Medal display */}
            <View style={styles.medalDisplay}>
              <Animated.View
                style={[
                  styles.medalImageContainer,
                  { transform: [{ rotate: rotation }] },
                ]}
              >
                <Image source={medal.image} style={styles.medalImage} />
              </Animated.View>

              <View style={styles.medalTextContainer}>
                <Text style={styles.medalName}>{t(medal.name)}</Text>
                <Text style={styles.medalDescription}>
                  {t(medal.description)}
                </Text>
                <View
                  style={[
                    styles.tierBadge,
                    { backgroundColor: getTierColor(medal.tier) },
                  ]}
                >
                  <Text style={styles.tierText}>
                    {medal.tier.toUpperCase()}
                  </Text>
                </View>
              </View>
            </View>

            {/* Close button */}
            <TouchableOpacity style={styles.continueButton} onPress={onClose}>
              <LinearGradient
                colors={["#007AFF", "#0056CC"]}
                style={styles.continueGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                <Text style={styles.continueText}>Continue</Text>
              </LinearGradient>
            </TouchableOpacity>
          </LinearGradient>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.85)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  container: {
    width: "100%",
    maxWidth: 350,
    borderRadius: 20,
    overflow: "hidden",
    elevation: 10,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 10,
    },
    shadowOpacity: 0.25,
    shadowRadius: 20,
  },
  gradient: {
    padding: 24,
    alignItems: "center",
  },
  header: {
    alignItems: "center",
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontFamily: "Poppins-Bold",
    color: "#fff",
    marginTop: 12,
    textAlign: "center",
  },
  medalDisplay: {
    alignItems: "center",
    marginBottom: 32,
  },
  medalImageContainer: {
    marginBottom: 20,
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 5,
    },
    shadowOpacity: 0.3,
    shadowRadius: 10,
  },
  medalImage: {
    width: 100,
    height: 100,
    borderRadius: 50,
  },
  medalTextContainer: {
    alignItems: "center",
  },
  medalName: {
    fontSize: 22,
    fontFamily: "Poppins-Bold",
    color: "#fff",
    textAlign: "center",
    marginBottom: 8,
  },
  medalDescription: {
    fontSize: 16,
    fontFamily: "Manrope-Regular",
    color: "#aaa",
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 12,
  },
  tierBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  tierText: {
    color: "#000",
    fontSize: 12,
    fontFamily: "Manrope-Bold",
  },
  continueButton: {
    width: "100%",
    borderRadius: 25,
    overflow: "hidden",
    elevation: 3,
    shadowColor: "#007AFF",
    shadowOffset: {
      width: 0,
      height: 3,
    },
    shadowOpacity: 0.3,
    shadowRadius: 5,
  },
  continueGradient: {
    paddingVertical: 16,
    alignItems: "center",
  },
  continueText: {
    color: "#fff",
    fontSize: 18,
    fontFamily: "Manrope-Bold",
  },
});
