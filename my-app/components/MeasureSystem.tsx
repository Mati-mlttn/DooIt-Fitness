import { STORAGE_KEYS } from "@/constants/storageKeys";
import React, { createContext, useContext, useState, useEffect } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { logger } from "@/utils/logger";

export type MeasurementSystem = "metric" | "imperial";

interface PreferencesContextType {
  measurementSystem: MeasurementSystem;
  setMeasurementSystem: (system: MeasurementSystem) => void;
  convertHeight: (cm: number) => { feet: number; inches: number };
  convertWeight: (kg: number) => number; // returns pounds
  convertToMetricHeight: (feet: number, inches: number) => number; // returns cm
  convertToMetricWeight: (pounds: number) => number; // returns kg
}

const PreferencesContext = createContext<PreferencesContextType | undefined>(
  undefined,
);

export const PreferencesProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [measurementSystem, setMeasurementSystem] =
    useState<MeasurementSystem>("metric");

  useEffect(() => {
    loadPreferences();
  }, []);

  const loadPreferences = async () => {
    try {
      const savedSystem = await AsyncStorage.getItem(
        STORAGE_KEYS.measurementSystem,
      );
      if (savedSystem) {
        setMeasurementSystem(savedSystem as MeasurementSystem);
      }
    } catch (error) {
      logger.error("Error loading measurement system:", error);
    }
  };

  const saveMeasurementSystem = async (system: MeasurementSystem) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEYS.measurementSystem, system);
      setMeasurementSystem(system);
    } catch (error) {
      logger.error("Error saving measurement system:", error);
    }
  };

  // Convert from metric to imperial.
  const convertHeight = (cm: number) => {
    const totalInches = cm / 2.54;
    const feet = Math.floor(totalInches / 12);
    const inches = Math.round(totalInches % 12);
    return { feet, inches };
  };

  const convertWeight = (kg: number) => {
    return Math.round(kg * 2.20462); // kg to pounds
  };

  // Convert from imperial to metric.
  const convertToMetricHeight = (feet: number, inches: number) => {
    const totalInches = feet * 12 + inches;
    return Math.round(totalInches * 2.54); // returns cm
  };

  const convertToMetricWeight = (pounds: number) => {
    return Math.round(pounds / 2.20462); // returns kg
  };

  return (
    <PreferencesContext.Provider
      value={{
        measurementSystem,
        setMeasurementSystem: saveMeasurementSystem,
        convertHeight,
        convertWeight,
        convertToMetricHeight,
        convertToMetricWeight,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
};

export const usePreferences = () => {
  const context = useContext(PreferencesContext);
  if (context === undefined) {
    throw new Error("usePreferences must be used within a PreferencesProvider");
  }
  return context;
};
