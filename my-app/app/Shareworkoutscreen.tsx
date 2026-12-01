import React, { useCallback, useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Share as RNShare,
  Platform,
  Image,
  Pressable,
  Animated,
  BackHandler,
  type ListRenderItemInfo,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { FontAwesome6, Entypo, Ionicons } from "@expo/vector-icons";
import { Share } from "iconsax-react-native";
import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
import { useTranslation } from "react-i18next";
import * as Sharing from "expo-sharing";
import ViewShot from "react-native-view-shot";
import * as NavigationBar from "expo-navigation-bar";
import Reanimated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from "react-native-reanimated";
import {
  SHARE_WORKOUT_COLLECTIONS,
  type ShareCardData,
} from "@/constants/ShareWorkoutCollections";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors } from "@/constants/theme";
import { logger } from "@/utils/logger";

const { width: screenWidth } = Dimensions.get("window");

// Responsive constants
const isSmallScreen = screenWidth < 380;
const isMediumScreen = screenWidth >= 380 && screenWidth < 460;

const responsiveSize = (small: number, medium: number, large: number) => {
  if (isSmallScreen) return small;
  if (isMediumScreen) return medium;
  return large;
};

const MENU_WIDTH = responsiveSize(200, 220, 240);
const MENU_ITEM_HEIGHT = responsiveSize(44, 48, 52);
const MENU_PADDING = 6;
const MENU_HEIGHT =
  SHARE_WORKOUT_COLLECTIONS.length * MENU_ITEM_HEIGHT + MENU_PADDING * 2;

// Card dimensions
const CARD_WIDTH = responsiveSize(
  screenWidth - 80,
  screenWidth - 70,
  screenWidth - 60,
);
const CARD_RADIUS = responsiveSize(24, 30, 36);
const CARD_PADDING = responsiveSize(24, 30, 36);

// Horizontal margin around each card inside its carousel slot.
// It is also the real gap between adjacent cards, so it is used both in
// styles and in the slot width calculation (itemWidth).
const VIEWSHOT_MARGIN = responsiveSize(8, 12, 16);

// All card illustrations share the same dimensions (1080x1350). That real
// aspect ratio gives the exact image height needed to fill the card width
// without stretching or cropping.
const SOURCE_IMAGE_WIDTH = 1080;
const SOURCE_IMAGE_HEIGHT = 1350;
const IMAGE_ASPECT_RATIO = SOURCE_IMAGE_HEIGHT / SOURCE_IMAGE_WIDTH;
const IMAGE_SECTION_HEIGHT = CARD_WIDTH * IMAGE_ASPECT_RATIO;

const LOGO_DARK = require("@/assets/icons/doit-text-1.png");
const LOGO_LIGHT = require("@/assets/icons/doit-text-2.png");

interface SetEntry {
  weight?: number;
  reps?: number;
}

interface Exercise {
  name: string;
  sets?: number;
  reps?: string;
  duration?: number;
  calories?: number;
  setDetails?: SetEntry[];
}

interface WorkoutData {
  routineName: string;
  routineId: string;
  duration?: number;
  exercises: Exercise[];
  type: "strength" | "cardio";
  timestamp?: string;
  date?: string;
}

interface CardSlotProps {
  index: number;
  scrollX: SharedValue<number>;
  itemWidth: number;
  children: React.ReactNode;
}

// Fixed slot for each carousel card. Its width (itemWidth) is EXACTLY the
// distance between cards, so centering needs no render-time math:
// snapToInterval + getItemLayout always keep the active card centered.
//
// While scrolling it applies a subtle "deck of cards" effect: the active card
// stays at scale 1 / opacity 1 while neighbors shrink to 0.9 and fade,
// interpolating continuously with scroll position.
const CardSlot: React.FC<CardSlotProps> = ({
  index,
  scrollX,
  itemWidth,
  children,
}) => {
  const animatedStyle = useAnimatedStyle(() => {
    const center = index * itemWidth;
    const inputRange = [center - itemWidth, center, center + itemWidth];

    return {
      transform: [
        {
          scale: interpolate(
            scrollX.value,
            inputRange,
            [0.9, 1, 0.9],
            Extrapolation.CLAMP,
          ),
        },
      ],
    };
  });

  return (
    <Reanimated.View style={[{ width: itemWidth }, animatedStyle]}>
      {children}
    </Reanimated.View>
  );
};

const ShareWorkoutScreen: React.FC = () => {
  const params = useLocalSearchParams();
  const { t } = useTranslation();
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const [activeIndex, setActiveIndex] = useState(0);
  const [activeCollectionId, setActiveCollectionId] = useState(
    SHARE_WORKOUT_COLLECTIONS[0].id,
  );
  const [activeMenu, setActiveMenu] = useState<"collections" | "info" | null>(
    null,
  );
  const [menuHeight, setMenuHeight] = useState(MENU_HEIGHT);

  const INFO_WIDTH = responsiveSize(240, 260, 280);

  // Shared carousel scroll value: drives each slot's scale and opacity
  // animations without crossing the JS thread.
  const scrollX = useSharedValue(0);
  // One ViewShot ref per index, used to capture the active card.
  const viewShotRefs = useRef<(ViewShot | null)[]>([]);
  // Synchronous mirror of activeIndex to detect changes without re-renders.
  const activeIndexRef = useRef(0);

  const menuAnim = useRef(new Animated.Value(0)).current;

  const [availableHeight, setAvailableHeight] = useState(0);

  const [textHeight, setTextHeight] = useState(0);

  const cardWidth =
    availableHeight > 0 && textHeight > 0
      ? Math.min(
          CARD_WIDTH,
          (availableHeight - textHeight - 8) / IMAGE_ASPECT_RATIO,
        )
      : CARD_WIDTH;
  const imageHeight = cardWidth * IMAGE_ASPECT_RATIO;

  // Real width of each slot: the card plus both side margins. Because this is
  // the exact distance between cards, snapToInterval always centers the active
  // card (the leftover space is split evenly via sidePadding).
  const itemWidth = cardWidth + VIEWSHOT_MARGIN * 2;
  const sidePadding = Math.max(0, (screenWidth - itemWidth) / 2);

  // The list key changes when the collection changes or the card width is
  // recalculated. Both cases remount the list at scroll 0, so the carousel
  // state must be reset to match.
  const listKey = `${activeCollectionId}:${Math.round(itemWidth)}`;

  const currentCollection =
    SHARE_WORKOUT_COLLECTIONS.find(
      (collection) => collection.id === activeCollectionId,
    ) ?? SHARE_WORKOUT_COLLECTIONS[0];

  // Last card pushed to the JS thread, stored in a shared value so the worklet
  // can compare without crossing the JS bridge on every scroll frame.
  const pushedIndexSV = useSharedValue(0);

  useEffect(() => {
    scrollX.value = 0;
    pushedIndexSV.value = 0;
    activeIndexRef.current = 0;
    setActiveIndex(0);
  }, [listKey, scrollX, pushedIndexSV]);

  // Single entry point for changing the active card. The ref avoids repeated
  // work when the worklet and the JS scroll-end events agree on the same index.
  const syncActiveIndex = (index: number) => {
    if (activeIndexRef.current === index) return;
    activeIndexRef.current = index;
    setActiveIndex(index);
  };

  // Convert a scroll offset into the nearest card index, clamped to the
  // current collection.
  const clampCardIndex = (offsetX: number) =>
    Math.min(
      Math.max(Math.round(offsetX / itemWidth), 0),
      currentCollection.cards.length - 1,
    );

  // Native scroll handler. It does two things on the UI thread:
  //  1. Updates scrollX so slot scale/opacity animate at native frame rate.
  //  2. Pushes the active card to the JS thread ONLY when the index changes.
  // Deriving the index from scroll itself (not only from onScrollEndDrag /
  // onMomentumScrollEnd) ensures "Share" captures the right card even when a
  // platform does not emit the momentum-end event after snapping.
  const onCarouselScroll = useAnimatedScrollHandler((event) => {
    scrollX.value = event.contentOffset.x;

    const index = Math.min(
      Math.max(Math.round(event.contentOffset.x / itemWidth), 0),
      currentCollection.cards.length - 1,
    );

    if (index !== pushedIndexSV.value) {
      pushedIndexSV.value = index;
      runOnJS(syncActiveIndex)(index);
    }
  });

  useEffect(() => {
    if (!activeMenu) return;
    Animated.spring(menuAnim, {
      toValue: 1,
      damping: 16,
      stiffness: 220,
      mass: 0.8,
      useNativeDriver: true,
    }).start();

    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      closeMenu();
      return true;
    });
    return () => sub.remove();
    // menuAnim is a stable ref; closeMenu only closes the already-open menu.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeMenu]);

  const closeMenu = () => {
    Animated.timing(menuAnim, {
      toValue: 0,
      duration: 120,
      useNativeDriver: true,
    }).start(() => setActiveMenu(null));
  };

  const handleCollectionSelect = (collectionId: string) => {
    setActiveCollectionId(collectionId);
    setActiveIndex(0);
    closeMenu();
  };

  const menuWidth = activeMenu === "info" ? INFO_WIDTH : MENU_WIDTH;

  // Cambiar el color de la navigation bar
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === "android") {
        NavigationBar.setBackgroundColorAsync(colors.background);
      }

      return () => {
        if (Platform.OS === "android") {
          NavigationBar.setBackgroundColorAsync(colors.background);
        }
      };
    }, [colors.background]),
  );

  const workoutData: WorkoutData = React.useMemo(() => {
    if (params.workoutData && typeof params.workoutData === "string") {
      try {
        return JSON.parse(decodeURIComponent(params.workoutData));
      } catch (error) {
        logger.error("Error parsing workout data:", error);
        return null;
      }
    }
    return null;
  }, [params.workoutData]);

  if (!workoutData) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.errorContainer}>
          <Text style={styles.errorText}>No workout data available</Text>
          <TouchableOpacity
            style={styles.errorButton}
            onPress={() => router.back()}
          >
            <Text style={styles.shareButtonText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const getTotalStats = () => {
    let totalSets = 0;
    let totalReps = 0;
    let totalCalories = 0;

    workoutData.exercises.forEach((exercise) => {
      if (workoutData.type === "cardio") {
        totalCalories += exercise.calories || 0;
      } else {
        if (exercise.setDetails && exercise.setDetails.length > 0) {
          totalSets += exercise.setDetails.length;
          exercise.setDetails.forEach((set) => {
            totalReps += set.reps || 0;
          });
        } else {
          totalSets += exercise.sets || 0;
          totalReps += parseInt(exercise.reps || "0") * (exercise.sets || 0);
        }
      }
    });

    return { totalSets, totalReps, totalCalories };
  };

  const formatDuration = (seconds?: number) => {
    if (!seconds) return "0 min";
    const minutes = Math.floor(seconds / 60);
    return `${minutes} min`;
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) {
      dateString = new Date().toISOString();
    }

    try {
      let date: Date;

      if (dateString.includes("/")) {
        const parts = dateString.split("/");
        const day = parseInt(parts[0]);
        const month = parseInt(parts[1]) - 1;
        let year = parseInt(parts[2]);

        if (year < 100) {
          year += 2000;
        }

        date = new Date(year, month, day);
      } else {
        date = new Date(dateString);
      }

      if (isNaN(date.getTime())) {
        return dateString;
      }

      const daysKeys = [
        "sunday",
        "monday",
        "tuesday",
        "wednesday",
        "thursday",
        "friday",
        "saturday",
      ];
      const monthsKeys = [
        "january",
        "february",
        "march",
        "april",
        "may",
        "june",
        "july",
        "august",
        "september",
        "october",
        "november",
        "december",
      ];

      const dayIndex = date.getDay();
      const monthIndex = date.getMonth();
      const day = date.getDate();
      const year = date.getFullYear();

      const dayName = t(`days.${daysKeys[dayIndex]}`);
      const monthName = t(`months.${monthsKeys[monthIndex]}`);

      return `${dayName}, ${day} ${monthName} ${year}`;
    } catch (error) {
      logger.error("Error formatting date:", error);
      return dateString || "";
    }
  };

  const stats = getTotalStats();

  const handleShare = async () => {
    try {
      const currentRef = viewShotRefs.current[activeIndex];
      if (currentRef) {
        const uri = await currentRef.capture?.();

        if (!uri) return;

        if (Platform.OS === "ios" || Platform.OS === "android") {
          const isAvailable = await Sharing.isAvailableAsync();
          if (isAvailable) {
            await Sharing.shareAsync(uri, {
              mimeType: "image/png",
              dialogTitle: "Share your workout",
            });
          }
        } else {
          await RNShare.share({
            message: `${workoutData.routineName} - ${workoutData.date}`,
            url: uri,
          });
        }
      }
    } catch (error) {
      logger.error("Error sharing:", error);
    }
  };

  // Render a card inside the carousel. Each item carries its own illustration
  // and palette, so every card in the collection lives in the list and is
  // reached by swiping.
  const renderCard = ({ item, index }: ListRenderItemInfo<ShareCardData>) => (
    <CardSlot index={index} scrollX={scrollX} itemWidth={itemWidth}>
      <ViewShot
        ref={(ref) => {
          viewShotRefs.current[index] = ref;
        }}
        options={{ format: "png", quality: 1.0 }}
        style={styles.viewShot}
      >
        <View
          style={[styles.card, { width: cardWidth }]}
          onLayout={(e) => {
            const { width, height } = e.nativeEvent.layout;
            setTextHeight(Math.round(height - width * IMAGE_ASPECT_RATIO));
          }}
        >
          {/* SECCION DE IMAGEN — ancho completo de la card */}
          <View
            style={[
              styles.imageSection,
              {
                height: imageHeight,
                backgroundColor: item.backgroundColor,
              },
            ]}
          >
            <Image
              source={item.image}
              style={styles.mainImage}
              resizeMode="cover"
            />
          </View>

          {/* SECCION DE FECHA */}
          <View
            style={[
              styles.dateSection,
              { backgroundColor: item.backgroundColor },
            ]}
          >
            <Text style={[styles.dateText, { color: item.textColor }]}>
              {formatDate(workoutData.date)}
            </Text>
          </View>

          {/* SECCION MINUTOS */}
          <View
            style={[
              styles.minutesSection,
              { backgroundColor: item.backgroundColor },
            ]}
          >
            <Text style={[styles.mainStatValue, { color: item.textColor }]}>
              {formatDuration(workoutData.duration)}
            </Text>
          </View>

          {/* SECCION DETALLE — 3 columnas de igual ancho, cada una en
              flexDirection "column" (valor arriba, label abajo) y
              centradas sin importar el largo del contenido. */}
          <View
            style={[
              styles.detailSection,
              { backgroundColor: item.backgroundColor },
            ]}
          >
            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Text style={[styles.statValue, { color: item.textColor }]}>
                  {workoutData.exercises.length}
                </Text>
                <Text style={[styles.statLabel, { color: item.textColor }]}>
                  {t("ResumeDetail.statsLabels.exercises")}
                </Text>
              </View>

              {workoutData.type === "strength" ? (
                <>
                  <View style={styles.statItem}>
                    <Text style={[styles.statValue, { color: item.textColor }]}>
                      {stats.totalSets}
                    </Text>
                    <Text style={[styles.statLabel, { color: item.textColor }]}>
                      {t("ResumeDetail.statsLabels.sets")}
                    </Text>
                  </View>
                  <View style={styles.statItem}>
                    <Text style={[styles.statValue, { color: item.textColor }]}>
                      {stats.totalReps}
                    </Text>
                    <Text style={[styles.statLabel, { color: item.textColor }]}>
                      {t("ResumeDetail.statsLabels.reps")}
                    </Text>
                  </View>
                </>
              ) : (
                <View style={styles.statItem}>
                  <Text style={[styles.statValue, { color: item.textColor }]}>
                    {stats.totalCalories}
                  </Text>
                  <Text style={[styles.statLabel, { color: item.textColor }]}>
                    {t("CardioDetail.calories")}
                  </Text>
                </View>
              )}
            </View>
          </View>

          {/* SECCION LOGO — elige entre 2 imágenes reales (dark/light)
              según logoVariant, en vez de aplicar tintColor. */}
          <View
            style={[
              styles.logoSection,
              { backgroundColor: item.backgroundColor },
            ]}
          >
            <Image
              source={item.logoVariant === "light" ? LOGO_LIGHT : LOGO_DARK}
              style={styles.logoImage}
              resizeMode="contain"
            />
          </View>
        </View>
      </ViewShot>
    </CardSlot>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <FontAwesome6 name="arrow-left" size={18} color={colors.primary} />
        </TouchableOpacity>

        <View style={styles.rightPill}>
          <TouchableOpacity
            onPress={() => setActiveMenu("info")}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Info"
          >
            <Ionicons name="bulb" size={18} color={colors.primary} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setActiveMenu("collections")}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Collection"
          >
            <Entypo
              name="dots-three-horizontal"
              size={18}
              color={colors.primary}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Carrusel de cards — solo se navega deslizando el dedo */}
      <View
        style={styles.carouselContainer}
        onLayout={(e) => setAvailableHeight(e.nativeEvent.layout.height)}
      >
        {/* Reanimated.FlatList (no el FlatList de RN): useAnimatedScrollHandler
            devuelve un objeto { workletEventHandler } que solo un componente
            Animated sabe convertir en una función para el prop onScroll. */}
        <Reanimated.FlatList
          key={listKey}
          data={currentCollection.cards}
          keyExtractor={(_, index) => String(index)}
          renderItem={renderCard}
          style={styles.carouselList}
          horizontal
          contentContainerStyle={{
            alignItems: "center",
            paddingHorizontal: sidePadding,
          }}
          showsHorizontalScrollIndicator={false}
          decelerationRate="fast"
          snapToInterval={itemWidth}
          disableIntervalMomentum
          bounces={false}
          overScrollMode="never"
          getItemLayout={(_, index) => ({
            length: itemWidth,
            offset: index * itemWidth,
            index,
          })}
          onScroll={onCarouselScroll}
          onScrollEndDrag={(event) =>
            syncActiveIndex(clampCardIndex(event.nativeEvent.contentOffset.x))
          }
          onMomentumScrollEnd={(event) =>
            syncActiveIndex(clampCardIndex(event.nativeEvent.contentOffset.x))
          }
          initialNumToRender={3}
          maxToRenderPerBatch={3}
          windowSize={3}
        />
      </View>

      <View style={styles.actionsContainer}>
        <TouchableOpacity style={styles.shareButton} onPress={handleShare}>
          <Share size={18} color={colors.primaryContrast} variant="Bold" />
          <Text style={styles.shareButtonText}>
            {t("WorkoutHistoryScreen.shareButton")}
          </Text>
        </TouchableOpacity>
      </View>

      {activeMenu && (
        <>
          <Pressable style={styles.menuOverlay} onPress={closeMenu} />
          <Animated.View
            onLayout={(e) => setMenuHeight(e.nativeEvent.layout.height)}
            style={[
              styles.collectionsMenu,
              {
                width: menuWidth,
                top: insets.top + 12 + responsiveSize(36, 44, 44) + 8,
                opacity: menuAnim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0, 1],
                  extrapolate: "clamp",
                }),
                transform: [
                  {
                    translateX: menuAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [menuWidth * 0.25, 0],
                    }),
                  },
                  {
                    translateY: menuAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-menuHeight * 0.25, 0],
                    }),
                  },
                  {
                    scale: menuAnim.interpolate({
                      inputRange: [0, 1],
                      outputRange: [0.5, 1],
                    }),
                  },
                ],
              },
            ]}
          >
            {activeMenu === "info" ? (
              <View style={styles.infoContainer}>
                <Text style={styles.infoTitleText}>
                  {t("ShareWorkoutScreen.infoTitleMessage")}
                </Text>
                <Text style={styles.infoText}>
                  {t("ShareWorkoutScreen.infoMessage")}
                </Text>
              </View>
            ) : (
              <>
                <Text style={styles.collectionsTitle} numberOfLines={1}>
                  {t("ShareWorkoutScreen.collectionsTitle")}
                </Text>

                {SHARE_WORKOUT_COLLECTIONS.map((collection) => {
                  const isSelected = collection.id === currentCollection.id;

                  return (
                    <Pressable
                      key={collection.id}
                      style={({ pressed }) => [
                        styles.collectionOption,
                        pressed && styles.collectionOptionPressed,
                      ]}
                      onPress={() => handleCollectionSelect(collection.id)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: isSelected }}
                    >
                      <Text
                        style={styles.collectionOptionName}
                        numberOfLines={1}
                      >
                        {t(collection.nameKey)}
                      </Text>
                      {isSelected && (
                        <Ionicons
                          name="checkmark"
                          size={18}
                          color={colors.primary}
                        />
                      )}
                    </Pressable>
                  );
                })}
              </>
            )}
          </Animated.View>
        </>
      )}
    </SafeAreaView>
  );
};

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: c.background,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: responsiveSize(12, 16, 24),
      paddingTop: 12,
    },
    headerTitleContainer: {
      ...StyleSheet.absoluteFillObject,
      top: 12,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: responsiveSize(96, 104, 112),
    },
    headerTitle: {
      color: c.textPrimary,
      fontSize: responsiveSize(19, 22, 26),
      fontFamily: "Manrope-SemiBold",
    },
    backButton: {
      width: responsiveSize(36, 44, 44),
      height: responsiveSize(36, 44, 44),
      borderRadius: 24,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: c.shadow,
      elevation: 20,
    },
    rightPill: {
      height: responsiveSize(36, 44, 44),
      paddingHorizontal: responsiveSize(14, 18, 18),
      borderRadius: 24,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      flexDirection: "row",
      alignItems: "center",
      gap: responsiveSize(16, 20, 24),
      shadowColor: c.shadow,
      elevation: 20,
    },
    errorContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: responsiveSize(16, 20, 24),
    },
    errorText: {
      color: "#fff",
      fontSize: responsiveSize(14, 16, 18),
      fontFamily: "Manrope-Medium",
      marginBottom: responsiveSize(16, 20, 24),
    },
    errorButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "#FFFFFF",
      paddingHorizontal: responsiveSize(24, 28, 32),
      paddingVertical: responsiveSize(14, 16, 18),
      borderRadius: responsiveSize(24, 30, 36),
    },
    carouselContainer: {
      flex: 1,
    },
    carouselList: {
      flex: 1,
    },
    viewShot: {
      borderRadius: CARD_RADIUS,
      marginHorizontal: VIEWSHOT_MARGIN,
    },
    // The container height is NOT hardcoded: it is the image height (derived
    // from the real aspect ratio) plus the natural height of the text sections.
    // This keeps everything aligned on any screen size.
    card: {
      width: CARD_WIDTH,
      borderRadius: CARD_RADIUS,
      overflow: "hidden",
      elevation: 20,
      shadowColor: c.shadow,
    },
    // --- IMAGE SECTION ---
    // Full card width and a fixed height proportional to the illustration's
    // real width (1080x1352), so it fills the width without stretching.
    imageSection: {
      width: "100%",
      height: IMAGE_SECTION_HEIGHT,
      overflow: "hidden",
    },
    mainImage: {
      width: "100%",
      height: "100%",
    },
    // --- SECCION DE FECHA ---
    dateSection: {
      paddingHorizontal: CARD_PADDING,
      paddingTop: responsiveSize(16, 20, 24),
      paddingBottom: responsiveSize(7, 9, 11),
    },
    dateText: {
      fontSize: responsiveSize(14, 16, 18),
      fontFamily: "Manrope-Medium",
      textAlign: "left",
    },
    // --- SECCION MINUTOS ---
    minutesSection: {
      paddingHorizontal: CARD_PADDING,
    },
    mainStatValue: {
      fontSize: responsiveSize(48, 64, 72),
      fontFamily: "Manrope-ExtraBold",
      lineHeight: responsiveSize(54, 70, 80),
      includeFontPadding: false,
    },
    // --- SECCION DETALLE ---
    detailSection: {
      paddingHorizontal: CARD_PADDING,
      paddingVertical: responsiveSize(2, 2, 2),
    },
    statsRow: {
      flexDirection: "row",
      alignItems: "stretch",
    },
    // flex: 1 makes all 3 (or 2) columns exactly the same width regardless of
    // text length. flexDirection "column" puts the value above the label, both
    // centered.
    statItem: {
      flex: 1,
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
    },
    statValue: {
      fontSize: responsiveSize(18, 20, 22),
      fontFamily: "Manrope-Bold",
      textAlign: "center",
    },
    statLabel: {
      fontSize: responsiveSize(11, 12, 13),
      fontFamily: "Manrope-Medium",
      marginTop: responsiveSize(3, 4, 5),
      textAlign: "center",
    },
    // --- SECCION LOGO ---
    logoSection: {
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: responsiveSize(12, 14, 16),
    },
    logoImage: {
      width: responsiveSize(60, 70, 80),
      height: responsiveSize(20, 25, 25),
    },
    actionsContainer: {
      flexDirection: "row",
      gap: responsiveSize(8, 10, 12),
      marginHorizontal: responsiveSize(12, 16, 24),
      marginBottom: responsiveSize(10, 20, 40),
    },
    shareButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: c.primary,
      minHeight: responsiveSize(48, 52, 56),
      borderRadius: 30,
    },
    shareButtonText: {
      color: c.primaryContrast,
      fontSize: responsiveSize(15, 16, 17),
      fontFamily: "Manrope-SemiBold",
      includeFontPadding: false,
    },
    menuOverlay: {
      ...StyleSheet.absoluteFillObject,
      zIndex: 30,
      elevation: 30,
    },
    collectionsMenu: {
      position: "absolute",
      right: responsiveSize(12, 16, 24),
      padding: MENU_PADDING,
      borderRadius: 20,
      backgroundColor: c.surface,
      zIndex: 31,
      elevation: 31,
    },
    infoContainer: {
      paddingHorizontal: 14,
      paddingVertical: 12,
    },
    collectionsTitle: {
      color: c.textPrimary,
      fontSize: responsiveSize(14, 14, 15),
      fontFamily: "Manrope-Bold",
      includeFontPadding: false,
      paddingHorizontal: 14,
      paddingTop: 10,
      paddingBottom: 6,
    },
    infoTitleText: {
      color: c.textPrimary,
      fontSize: responsiveSize(14, 14, 15),
      lineHeight: responsiveSize(18, 20, 21),
      fontFamily: "Manrope-Bold",
      includeFontPadding: false,
      marginBottom: 5,
    },
    infoText: {
      color: c.textPrimary,
      fontSize: responsiveSize(13, 13, 13),
      fontFamily: "Manrope-Medium",
      includeFontPadding: false,
    },
    collectionOption: {
      height: MENU_ITEM_HEIGHT,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 14,
      borderRadius: 14,
    },
    collectionOptionPressed: {
      backgroundColor: c.surfaceMuted,
    },
    collectionOptionName: {
      flex: 1,
      color: c.textSecondary,
      fontSize: responsiveSize(13, 13, 13),
      fontFamily: "Manrope-SemiBold",
      includeFontPadding: false,
    },
  });

export default ShareWorkoutScreen;
