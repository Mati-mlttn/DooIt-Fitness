import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import AsyncStorage from "@react-native-async-storage/async-storage";

import en from "./locales/en.json";
import es from "./locales/es.json";

// Función para inicializar i18n
const initializeI18n = async () => {
  const savedLanguage = await AsyncStorage.getItem("@user_language");

  await i18n.use(initReactI18next).init({
    compatibilityJSON: "v3",
    lng: savedLanguage || "en",
    fallbackLng: "es",
    resources: {
      en: { translation: en },
      es: { translation: es },
    },
    interpolation: {
      escapeValue: false,
    },
  });
};

initializeI18n();

export default i18n;
