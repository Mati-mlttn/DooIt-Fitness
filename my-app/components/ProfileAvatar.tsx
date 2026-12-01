import React from "react";
import { Image, StyleSheet, View } from "react-native";
import { User } from "iconsax-react-native";
import { useProfilePhoto } from "@/hooks/useProfilePhoto";

interface ProfileAvatarProps {
  size?: number;
  color?: string;
  focused?: boolean;
}

export default function ProfileAvatar({
  size = 26,
  color = "#fff",
  focused = false,
}: ProfileAvatarProps) {
  const photoUri = useProfilePhoto();

  if (!photoUri) {
    return (
      <User size={size} color={color} variant={focused ? "Bold" : "Outline"} />
    );
  }

  return (
    <View
      style={[
        styles.container,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: focused ? color : "transparent",
        },
      ]}
    >
      <Image
        source={{ uri: photoUri }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        resizeMode="cover"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
});
