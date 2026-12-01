import React from "react";
import { Tabs } from "expo-router";
import { StyleSheet } from "react-native";
import { BottomSheetModalProvider } from "@gorhom/bottom-sheet";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ArchiveBook,
  Chart2,
  DirectNormal,
  Notepad,
} from "iconsax-react-native";
import ProfileAvatar from "@/components/ProfileAvatar";
import { useTheme } from "@/components/ThemeProvider";

export default function TabLayout() {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  return (
    <GestureHandlerRootView style={styles.container}>
      <BottomSheetModalProvider>
        <Tabs
          screenOptions={{
            headerShown: false,
            tabBarStyle: {
              position: "absolute",
              height: 75 + insets.bottom,
              overflow: "hidden",
              borderTopWidth: 2,
              borderColor: colors.tabBarBorder,
              backgroundColor: colors.tabBarBackground,
              paddingTop: "5%",
              paddingBottom: insets.bottom,
            },

            tabBarActiveTintColor: colors.tabBarActive,
            tabBarInactiveTintColor: colors.tabBarInactive,
            tabBarLabelStyle: { fontFamily: "Manrope-SemiBold", fontSize: 10 },
          }}
        >
          <Tabs.Screen
            name="home"
            options={{
              animation: "shift",
              title: "",
              tabBarIcon: ({ color, focused }) => (
                <Chart2
                  color={color}
                  variant={focused ? "Bold" : "Outline"}
                  size={26}
                />
              ),
            }}
          />
          <Tabs.Screen
            name="muscles"
            options={{
              animation: "shift",
              title: "",
              tabBarIcon: ({ color, focused }) => (
                <Notepad
                  color={color}
                  variant={focused ? "Bold" : "Outline"}
                  size={26}
                />
              ),
            }}
          />
          <Tabs.Screen
            name="index"
            options={{
              animation: "shift",
              title: "",
              tabBarIcon: ({ color, focused }) => (
                <DirectNormal
                  color={color}
                  variant={focused ? "Bold" : "Outline"}
                  size={26}
                />
              ),
            }}
          />
          <Tabs.Screen
            name="history"
            options={{
              animation: "shift",
              title: "",
              tabBarIcon: ({ color, focused }) => (
                <ArchiveBook
                  color={color}
                  variant={focused ? "Bold" : "Outline"}
                  size={26}
                />
              ),
            }}
          />
          <Tabs.Screen
            name="perfil"
            options={{
              animation: "shift",
              title: "",
              tabBarIcon: ({ color, focused }) => (
                <ProfileAvatar color={color} focused={focused} size={28} />
              ),
            }}
          />
        </Tabs>
      </BottomSheetModalProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  blurStyle: {
    ...StyleSheet.absoluteFillObject,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: "hidden",
  },
  container: {
    flex: 1,
  },
});
