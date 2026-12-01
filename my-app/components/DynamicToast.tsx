import { MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useEffect, useRef } from "react";
import { Animated, StyleSheet, Text, View, Dimensions } from "react-native";
import { useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors } from "@/constants/theme";

const { width } = Dimensions.get("window");

// Responsive constants
const isSmallScreen = width < 380;
const isMediumScreen = width >= 380 && width < 460;

// Dynamic sizing function
const responsiveSize = (small: number, medium: number, large: number) => {
  if (isSmallScreen) return small;
  if (isMediumScreen) return medium;
  return large;
};

interface Props {
  visible: boolean;
  message: string;
  onHide: () => void;
  position?: "top" | "bottom";
  // New props for the enhanced design
  activity?: string;
  progress?: number; // 0-1 for progress ring
  icon?: React.ReactNode;
}

const DynamicToast = ({
  visible,
  message,
  onHide,
  position = "top",
  activity = "Running",
  progress = 0.7,
  icon,
}: Props) => {
  const styles = useThemedStyles(makeStyles);
  const initialValue = position === "top" ? -20 : 20;
  const finalValue = position === "top" ? -5 : -45;
  const translateY = useRef(new Animated.Value(initialValue)).current;
  const opacity = useRef(new Animated.Value(0)).current;
  const scale = useRef(new Animated.Value(0.8)).current;
  const timeoutRef = useRef<NodeJS.Timeout>();

  useEffect(() => {
    if (visible) {
      // Limpiar timeout anterior si existe
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      translateY.setValue(initialValue);
      opacity.setValue(0);
      scale.setValue(0.8);

      // Enter animation.
      Animated.parallel([
        Animated.spring(translateY, {
          toValue: finalValue,
          friction: 6,
          tension: 70,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.spring(scale, {
          toValue: 1,
          friction: 5,
          tension: 80,
          useNativeDriver: true,
        }),
      ]).start(() => {
        // Exit animation after 3 seconds.
        timeoutRef.current = setTimeout(() => {
          Animated.parallel([
            Animated.timing(translateY, {
              toValue: position === "top" ? -200 : 200,
              duration: 400,
              useNativeDriver: true,
            }),
            Animated.timing(opacity, {
              toValue: 0,
              duration: 400,
              useNativeDriver: true,
            }),
            Animated.spring(scale, {
              toValue: 0.6,
              friction: 8,
              tension: 120,
              useNativeDriver: true,
            }),
          ]).start(() => {
            onHide();
          });
        }, 3000);
      });
    }

    // Cleanup function
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
    // Animated values are stable refs; onHide is intentionally read at hide time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, position, initialValue, finalValue]);

  if (!visible) return null;

  // Default icon component that uses the iconSource prop
  const DefaultIcon = () => (
    <View style={styles.iconContainer}>
      <MaterialCommunityIcons
        name="check-decagram"
        size={responsiveSize(28, 32, 36)}
        color="#20bd3aff"
      />
    </View>
  );

  return (
    <Animated.View
      style={[
        styles.toastContainer,
        position === "top" ? styles.topPosition : styles.bottomPosition,
        {
          transform: [{ translateY }, { scale }],
          opacity,
        },
      ]}
    >
      <View style={styles.contentContainer}>
        {/* Left side - Icon */}
        <View style={styles.leftSection}>{icon || <DefaultIcon />}</View>

        {/* Middle section - Text content */}
        <View style={styles.middleSection}>
          <Text style={styles.activityLabel}>{message}</Text>
          <Text style={styles.activityName}>{activity}</Text>
        </View>
      </View>
    </Animated.View>
  );
};

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    toastContainer: {
      position: "absolute",
      alignSelf: "center",
      backgroundColor: "#fff",
      borderRadius: responsiveSize(25, 30, 35),
      paddingHorizontal: responsiveSize(16, 20, 24),
      paddingVertical: responsiveSize(6, 8, 10),
      zIndex: 9999,
      minWidth: responsiveSize(220, 250, 280),
      shadowColor: c.shadow,
      shadowOffset: {
        width: 0,
        height: 4,
      },
      shadowOpacity: 0.3,
      shadowRadius: 8,
      elevation: 8,
    },
    topPosition: {
      top: responsiveSize(40, 50, 60),
    },
    bottomPosition: {
      bottom: responsiveSize(40, 50, 60),
    },
    contentContainer: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    leftSection: {
      marginRight: responsiveSize(10, 12, 14),
    },
    iconContainer: {
      width: responsiveSize(28, 32, 36),
      height: responsiveSize(28, 32, 36),
      borderRadius: responsiveSize(14, 16, 18),
      alignItems: "center",
      justifyContent: "center",
    },
    iconImage: {
      width: responsiveSize(20, 23, 26),
      height: responsiveSize(20, 23, 26),
    },
    middleSection: {
      flex: 1,
      marginRight: responsiveSize(10, 12, 14),
    },
    activityLabel: {
      color: "#555",
      fontSize: responsiveSize(10, 12, 14),
      fontFamily: "Manrope-Regular",
      marginBottom: responsiveSize(1, 2, 3),
    },
    activityName: {
      color: "#111",
      fontSize: responsiveSize(12, 14, 16),
      fontFamily: "Manrope-SemiBold",
    },
    rightSection: {
      flexDirection: "row",
      alignItems: "center",
    },
    statsContainer: {
      alignItems: "flex-end",
      marginRight: responsiveSize(10, 12, 14),
    },
    progressContainer: {
      width: responsiveSize(35, 40, 45),
      height: responsiveSize(35, 40, 45),
      backgroundColor: "#30C759",
      borderRadius: 50,
      alignItems: "center",
      justifyContent: "center",
    },
    checkContainer: {
      position: "absolute",
      alignItems: "center",
      justifyContent: "center",
    },
    progressRing: {
      transform: [{ rotate: "-90deg" }],
    },
  });

export default DynamicToast;
