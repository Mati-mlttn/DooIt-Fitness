import React, { useState, useEffect } from "react";
import {
  ActivityIndicator,
  Image,
  type ImageStyle,
  type StyleProp,
} from "react-native";
import * as FileSystem from "expo-file-system";

interface ExerciseImageProps {
  exerciseId: string;
  imageIndex: number;
  style?: StyleProp<ImageStyle>;
}

const ExerciseImage = ({
  exerciseId,
  imageIndex,
  style,
}: ExerciseImageProps) => {
  const [imageUri, setImageUri] = useState<string | null>(null);

  useEffect(() => {
    const fileUri = `${FileSystem.documentDirectory}${exerciseId}-${imageIndex}.jpg`;
    setImageUri(fileUri);
  }, [exerciseId, imageIndex]);

  return imageUri ? (
    <Image
      source={{ uri: imageUri }}
      style={[
        { width: 150, height: 150, borderRadius: 5, margin: 5 },
        style, // Aplicar estilos personalizados
      ]}
    />
  ) : (
    <ActivityIndicator size="small" color="#999" />
  );
};

export default ExerciseImage;
