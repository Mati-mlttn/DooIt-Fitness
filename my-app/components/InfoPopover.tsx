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
  Text,
  View,
} from "react-native";
import { FontAwesome6 } from "@expo/vector-icons";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors } from "@/constants/theme";

const { width } = Dimensions.get("window");
const isSmallScreen = width < 380;
const isMediumScreen = width >= 380 && width < 460;

const responsiveSize = (small: number, medium: number, large: number) => {
  if (isSmallScreen) return small;
  if (isMediumScreen) return medium;
  return large;
};

/** Ancho por defecto del popover y espacio que ocupan su padding y borde. */
export const INFO_POPOVER_WIDTH = responsiveSize(240, 260, 280);
export const INFO_POPOVER_CONTENT_INSET = 30; // 14 + 14 de padding + 2 de borde

const SCREEN_MARGIN = 12;
const ANCHOR_GAP = 8;

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(value, max));

/** Rectángulo devuelto por `measureInWindow` (coordenadas de ventana). */
type Rect = { x: number; y: number; w: number; h: number };

/** Rectángulo del botón y tamaño de la raíz, relativos a la vista raíz. */
type InfoAnchor = {
  x: number;
  y: number;
  w: number;
  h: number;
  rootW: number;
  rootH: number;
};

export type InfoPopoverMenuHandle = {
  show: (anchor: InfoAnchor, payload?: unknown) => void;
};

/**
 * Uso en la pantalla:
 *  - `rootRef` va en la vista raíz de la pantalla (con collapsable={false}).
 *  - `open(view, payload)` abre el popover anclado a `view`. Con un solo botón
 *    basta `buttonRef` + <InfoPopoverButton />; con varios (una lista) usa
 *    <InfoPopoverTrigger /> y pasa el dato en `payload`.
 *  - `menuRef` va en <InfoPopoverMenu />, como último hijo de la raíz.
 *
 * El hook no guarda estado: el estado del popover vive dentro de
 * <InfoPopoverMenu />, así que abrirlo NO vuelve a renderizar la pantalla.
 *
 * Tampoco usa <Modal>: en Android un Modal abre otra ventana y oscurece la
 * barra de navegación. Es una capa normal dentro de la pantalla.
 */
export function useInfoPopover() {
  const rootRef = useRef<View>(null);
  const buttonRef = useRef<View>(null);
  const menuRef = useRef<InfoPopoverMenuHandle>(null);
  // Increment on each open to discard measurements from previous opens that
  // resolve late (prevents an old retry from reopening the popover).
  const openTokenRef = useRef(0);

  const open = useCallback((view?: View | null, payload?: unknown) => {
    const root = rootRef.current;
    const button = view ?? buttonRef.current;
    if (!root || !button) return;

    // Increment on each open to discard measurements from previous opens that
    // resolve late (prevents an old retry from reopening the popover).
    const token = ++openTokenRef.current;

    // Both measurements are requested in parallel (window coordinates).
    // Subtracting the root from the button cancels the bottom sheet's
    // translateY because both share the same offset: it gives the position
    // relative to the root, where the popover is absolutely positioned.
    let rootRect: Rect | undefined;
    let buttonRect: Rect | undefined;

    const done = () => {
      if (token !== openTokenRef.current) return; // apertura obsoleta
      if (!rootRect || !buttonRect) return;
      menuRef.current?.show(
        {
          x: buttonRect.x - rootRect.x,
          y: buttonRect.y - rootRect.y,
          w: buttonRect.w,
          h: buttonRect.h,
          rootW: rootRect.w,
          rootH: rootRect.h,
        },
        payload,
      );
    };

    root.measureInWindow((x, y, w, h) => {
      rootRect = { x, y, w, h };
      done();
    });
    button.measureInWindow((x, y, w, h) => {
      buttonRect = { x, y, w, h };
      done();
    });
  }, []);

  return { rootRef, buttonRef, menuRef, open };
}

type InfoPopoverButtonProps = {
  buttonRef: React.RefObject<View | null>;
  onPress: (view: View | null) => void;
  accessibilityLabel?: string;
};

/** Botón con icono de bombilla, para un único popover por pantalla. */
export function InfoPopoverButton({
  buttonRef,
  onPress,
  accessibilityLabel = "Info",
}: InfoPopoverButtonProps) {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <View ref={buttonRef as React.Ref<View>} collapsable={false}>
      <Pressable
        onPress={() => onPress(buttonRef.current)}
        hitSlop={8}
        style={({ pressed }) => [
          styles.button,
          pressed && styles.buttonPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
      >
        <FontAwesome6
          name="info"
          size={responsiveSize(16, 17, 17)}
          color={colors.textSecondary}
        />
      </Pressable>
    </View>
  );
}

type InfoPopoverTriggerProps = {
  /** Recibe la vista que se usa como ancla; pásala a `open(view, payload)`. */
  onOpen: (view: View | null) => void;
  /** Render-prop: recibe la función que debes llamar al presionar tu botón. */
  children: (open: () => void) => React.ReactNode;
};

/**
 * Ancla para botones propios, pensada para listas (un ancla por elemento):
 *
 *   <InfoPopoverTrigger onOpen={(view) => info.open(view, item)}>
 *     {(press) => <TouchableOpacity onPress={press}>...</TouchableOpacity>}
 *   </InfoPopoverTrigger>
 */
export function InfoPopoverTrigger({
  onOpen,
  children,
}: InfoPopoverTriggerProps) {
  const ref = useRef<View>(null);

  return (
    <View ref={ref} collapsable={false}>
      {children(() => onOpen(ref.current))}
    </View>
  );
}

type InfoPopoverMenuProps = {
  /** Contenido simple: texto con título opcional. */
  text?: string;
  title?: string;
  /** Contenido propio; recibe el `payload` pasado a `open`. Tiene prioridad. */
  renderContent?: (payload: unknown) => React.ReactNode;
  /** Ancho del popover (por defecto INFO_POPOVER_WIDTH). */
  width?: number;
};

export const InfoPopoverMenu = forwardRef<
  InfoPopoverMenuHandle,
  InfoPopoverMenuProps
>(function InfoPopoverMenu(
  { text, title, renderContent, width: widthProp = INFO_POPOVER_WIDTH },
  ref,
) {
  const styles = useThemedStyles(makeStyles);
  const anim = useRef(new Animated.Value(0)).current;
  const [session, setSession] = useState<{
    anchor: InfoAnchor;
    payload: unknown;
  } | null>(null);
  // 0 = not measured yet; hidden until the real height is known.
  const [popoverHeight, setPopoverHeight] = useState(0);
  const isOpen = session !== null;
  const isMeasured = popoverHeight > 0;

  useImperativeHandle(
    ref,
    () => ({
      show: (anchor, payload) => {
        anim.setValue(0);
        setPopoverHeight(0);
        setSession({ anchor, payload });
      },
    }),
    [anim],
  );

  const close = useCallback(() => {
    Animated.timing(anim, {
      toValue: 0,
      duration: 120,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setSession(null);
    });
  }, [anim]);

  // The animation starts once the height is known, so the popover can be
  // placed below or above the button without a visible jump.
  useEffect(() => {
    if (!isOpen || !isMeasured) return;
    Animated.spring(anim, {
      toValue: 1,
      damping: 16,
      stiffness: 220,
      mass: 0.8,
      useNativeDriver: true,
    }).start();
  }, [isOpen, isMeasured, anim]);

  useEffect(() => {
    if (!isOpen) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      close();
      return true;
    });
    return () => sub.remove();
  }, [isOpen, close]);

  if (!session) return null;

  const { anchor, payload } = session;
  const popoverWidth = Math.min(widthProp, anchor.rootW - SCREEN_MARGIN * 2);

  // Horizontal: align to the button edge nearest to its side.
  const alignLeft = anchor.x + anchor.w / 2 < anchor.rootW / 2;
  const horizontal = alignLeft
    ? {
        left: clamp(
          anchor.x,
          SCREEN_MARGIN,
          anchor.rootW - popoverWidth - SCREEN_MARGIN,
        ),
      }
    : {
        right: clamp(
          anchor.rootW - (anchor.x + anchor.w),
          SCREEN_MARGIN,
          anchor.rootW - popoverWidth - SCREEN_MARGIN,
        ),
      };

  // Vertical: below the button; above if it does not fit below and there is
  // more room above.
  const spaceBelow = anchor.rootH - (anchor.y + anchor.h);
  const spaceAbove = anchor.y;
  const placeAbove =
    isMeasured &&
    spaceBelow < popoverHeight + ANCHOR_GAP + SCREEN_MARGIN &&
    spaceAbove > spaceBelow;
  const vertical = placeAbove
    ? { bottom: anchor.rootH - anchor.y + ANCHOR_GAP }
    : { top: anchor.y + anchor.h + ANCHOR_GAP };

  const dirX = alignLeft ? -1 : 1;
  const dirY = placeAbove ? 1 : -1;

  return (
    <>
      {/* El overlay solo captura toques cuando el popover ya es visible; si no,
          sería una capa invisible que "traga" el primer toque. */}
      <Pressable
        style={styles.overlay}
        onPress={close}
        pointerEvents={isMeasured ? "auto" : "none"}
        accessibilityElementsHidden={!isMeasured}
        importantForAccessibility={isMeasured ? "auto" : "no-hide-descendants"}
      />
      <Animated.View
        onLayout={(e) => {
          const h = e.nativeEvent.layout.height;
          setPopoverHeight((prev) => (prev === h ? prev : h));
        }}
        style={[
          styles.popover,
          {
            width: popoverWidth,
            ...horizontal,
            ...vertical,
            opacity: anim.interpolate({
              inputRange: [0, 1],
              outputRange: [0, 1],
              extrapolate: "clamp",
            }),
            transform: [
              {
                translateX: anim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [dirX * popoverWidth * 0.25, 0],
                }),
              },
              {
                translateY: anim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [dirY * popoverHeight * 0.25, 0],
                }),
              },
              {
                scale: anim.interpolate({
                  inputRange: [0, 1],
                  outputRange: [0.5, 1],
                }),
              },
            ],
          },
        ]}
      >
        {renderContent ? (
          renderContent(payload)
        ) : (
          <>
            {title ? <Text style={styles.title}>{title}</Text> : null}
            {text ? <Text style={styles.text}>{text}</Text> : null}
          </>
        )}
      </Animated.View>
    </>
  );
});

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    button: {
      width: responsiveSize(28, 30, 32),
      height: responsiveSize(28, 30, 32),
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
    },
    buttonPressed: {
      opacity: 0.7,
    },
    overlay: {
      ...StyleSheet.absoluteFillObject,
      zIndex: 30,
      elevation: 30,
    },
    popover: {
      position: "absolute",
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: 20,
      backgroundColor: c.surfaceElevated,
      borderWidth: 1,
      borderColor: c.border,
      shadowColor: c.shadow,
      shadowOpacity: 0.25,
      shadowRadius: 12,
      shadowOffset: { width: 0, height: 6 },
      zIndex: 31,
      elevation: 31,
    },
    title: {
      color: c.textPrimary,
      fontSize: responsiveSize(14, 14, 15),
      lineHeight: responsiveSize(18, 20, 21),
      fontFamily: "Manrope-Bold",
      includeFontPadding: false,
      marginBottom: 5,
    },
    text: {
      color: c.textPrimary,
      fontSize: 13,
      lineHeight: 18,
      fontFamily: "Manrope-Medium",
      includeFontPadding: false,
    },
  });
