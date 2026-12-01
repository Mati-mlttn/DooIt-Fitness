import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import {
  Animated,
  BackHandler,
  Dimensions,
  Pressable,
  StyleSheet,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors } from "@/constants/theme";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

const SIDE_MARGIN = 15;

export const TUTORIAL_PANEL_WIDTH = SCREEN_WIDTH - SIDE_MARGIN * 2;
export const TUTORIAL_PANEL_PADDING = 16;

const CLOSE_DURATION = 120;
const FLOAT_BOTTOM = 18;

export type TutorialPanelHandle = {
  open: (payload?: unknown) => void;
  close: () => void;
  toggle: (payload?: unknown) => void;
};

type TutorialPanelProps = {
  renderContent: (payload: unknown) => React.ReactNode;
};

export const TutorialPanel = forwardRef<
  TutorialPanelHandle,
  TutorialPanelProps
>(function TutorialPanel({ renderContent }, ref) {
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const anim = useRef(new Animated.Value(0)).current;
  const openRef = useRef(false);
  const [session, setSession] = useState<{ payload: unknown } | null>(null);
  const isOpen = session !== null;

  const open = useCallback(
    (payload?: unknown) => {
      openRef.current = true;
      anim.setValue(0);
      setSession({ payload });
    },
    [anim],
  );

  const close = useCallback(() => {
    Animated.timing(anim, {
      toValue: 0,
      duration: CLOSE_DURATION,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) {
        openRef.current = false;
        setSession(null);
      }
    });
  }, [anim]);

  const toggle = useCallback(
    (payload?: unknown) => {
      if (openRef.current) close();
      else open(payload);
    },
    [open, close],
  );

  useImperativeHandle(ref, () => ({ open, close, toggle }), [
    open,
    close,
    toggle,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    Animated.spring(anim, {
      toValue: 1,
      damping: 16,
      stiffness: 220,
      mass: 0.8,
      useNativeDriver: true,
    }).start();
  }, [isOpen, anim]);

  useEffect(() => {
    if (!isOpen) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      close();
      return true;
    });
    return () => sub.remove();
  }, [isOpen, close]);

  if (!session) return null;

  const panelLeft = SIDE_MARGIN;

  return (
    <>
      <Pressable
        style={styles.backdrop}
        onPress={close}
        accessibilityElementsHidden
        importantForAccessibility="no"
      />
      <Pressable onPress={close} accessibilityRole="button">
        <Animated.View
          style={[
            styles.panel,
            {
              left: panelLeft,
              width: TUTORIAL_PANEL_WIDTH,
              paddingBottom: Math.max(insets.bottom, 16),
              transformOrigin: "bottom center",
              opacity: anim.interpolate({
                inputRange: [0, 1],
                outputRange: [0, 1],
                extrapolate: "clamp",
              }),
              transform: [
                {
                  scale: anim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0.2, 1],
                  }),
                },
              ],
            },
          ]}
        >
          {renderContent(session.payload)}
        </Animated.View>
      </Pressable>
    </>
  );
});

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    backdrop: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "transparent",
      zIndex: 40,
      elevation: 40,
    },
    panel: {
      position: "absolute",
      bottom: FLOAT_BOTTOM,
      backgroundColor: c.surfaceElevated,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: c.border,
      paddingHorizontal: TUTORIAL_PANEL_PADDING,
      paddingVertical: 16,
      zIndex: 41,
      elevation: 9,
      shadowColor: c.shadow,
      shadowOpacity: 0.28,
      shadowRadius: 16,
      shadowOffset: { width: 0, height: 8 },
    },
  });
