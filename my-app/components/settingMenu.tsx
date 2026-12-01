import { STORAGE_KEYS } from "@/constants/storageKeys";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Linking,
  Image,
  Platform,
  Dimensions,
  Alert,
  ActivityIndicator,
  TextInput,
  Keyboard,
} from "react-native";
import Constants from "expo-constants";
import {
  FontAwesome6,
  Ionicons,
  AntDesign,
  Octicons,
} from "@expo/vector-icons";
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import React, {
  useCallback,
  forwardRef,
  useImperativeHandle,
  useState,
  useEffect,
} from "react";
import { useTranslation } from "react-i18next";
import i18n from "../i18n";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  ArchiveBox,
  GallerySlash,
  Profile2User,
  RulerPen,
  ShieldSecurity,
  User,
} from "iconsax-react-native";
import { usePreferences } from "@/components/MeasureSystem";
import {
  useTheme,
  useThemeMode,
  useThemedStyles,
} from "@/components/ThemeProvider";
import { ThemeColors } from "@/constants/theme";
import ProfileAvatar from "@/components/ProfileAvatar";
import { useProfilePhoto } from "@/hooks/useProfilePhoto";
import {
  pickProfilePhoto,
  removeProfilePhoto,
} from "@/services/ProfilePhotoService";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DataBackupSheet, {
  DataBackupSheetRef,
} from "@/components/DataBackupSheet";
import { logger } from "@/utils/logger";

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

const PROFILE_STORAGE_KEY = STORAGE_KEYS.profileData;

const loadStoredProfileName = async (): Promise<string> => {
  try {
    const storedProfile = await AsyncStorage.getItem(PROFILE_STORAGE_KEY);
    if (!storedProfile) return "";

    const parsedProfile = JSON.parse(storedProfile) as { name?: unknown };
    return typeof parsedProfile?.name === "string" ? parsedProfile.name : "";
  } catch (error) {
    logger.error("Failed to load profile name:", error);
    return "";
  }
};

const persistProfileName = async (name: string) => {
  let profile: Record<string, unknown> = {};

  try {
    const storedProfile = await AsyncStorage.getItem(PROFILE_STORAGE_KEY);
    if (storedProfile) {
      const parsedProfile = JSON.parse(storedProfile) as unknown;
      if (
        parsedProfile &&
        typeof parsedProfile === "object" &&
        !Array.isArray(parsedProfile)
      ) {
        profile = parsedProfile as Record<string, unknown>;
      }
    }
  } catch (error) {
    logger.error("Failed to read profile data:", error);
  }

  await AsyncStorage.setItem(
    PROFILE_STORAGE_KEY,
    JSON.stringify({ ...profile, name }),
  );
};

const MAX_PROFILE_NAME_LENGTH = 20;

const SheetHeader = ({
  title,
  subtitle,
  action,
  onAction,
}: {
  title: string;
  subtitle: string;
  action: "back" | "close";
  onAction: () => void;
}) => {
  const { colors } = useTheme();
  const styles = useThemedStyles(makeStyles);

  return (
    <View style={styles.headerContainer}>
      {action === "back" ? (
        <TouchableOpacity
          style={styles.headerActionButton}
          onPress={onAction}
          activeOpacity={0.7}
        >
          <FontAwesome6
            name="arrow-left"
            size={16}
            color={colors.textPrimary}
          />
        </TouchableOpacity>
      ) : (
        <View style={styles.headerSpacer} />
      )}

      <View style={styles.headerTitleContainer}>
        <Text style={styles.headerTitle} numberOfLines={1} adjustsFontSizeToFit>
          {title}
        </Text>
        <Text style={styles.headerSubtitle} numberOfLines={2}>
          {subtitle}
        </Text>
      </View>

      {action === "close" ? (
        <TouchableOpacity
          style={styles.headerActionButton}
          onPress={onAction}
          activeOpacity={0.7}
        >
          <Ionicons name="close" size={20} color={colors.textPrimary} />
        </TouchableOpacity>
      ) : (
        <View style={styles.headerSpacer} />
      )}
    </View>
  );
};

export type ProfileEditSheetRef = {
  present: () => void;
  dismiss: () => void;
};

interface ProfileEditSheetProps {
  onSaved?: () => void;
}

const ProfileEditSheet = forwardRef<ProfileEditSheetRef, ProfileEditSheetProps>(
  ({ onSaved }, ref) => {
    const { t } = useTranslation();
    const { colors } = useTheme();
    const styles = useThemedStyles(makeStyles);
    const insets = useSafeAreaInsets();
    const bottomSheetModalRef = React.useRef<BottomSheetModal>(null);
    const photoUri = useProfilePhoto();
    const nameRef = React.useRef("");
    const [initialName, setInitialName] = useState("");
    const [inputKey, setInputKey] = useState(0);
    const [isPickingPhoto, setIsPickingPhoto] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    const dismiss = () => {
      bottomSheetModalRef.current?.dismiss();
    };

    const openSheet = async () => {
      const storedName = (await loadStoredProfileName()).slice(
        0,
        MAX_PROFILE_NAME_LENGTH,
      );
      nameRef.current = storedName;
      setInitialName(storedName);
      setInputKey((currentKey) => currentKey + 1);
      bottomSheetModalRef.current?.present();
    };

    useImperativeHandle(ref, () => ({
      present: () => {
        void openSheet();
      },
      dismiss,
    }));

    const handleNameChange = (value: string) => {
      nameRef.current = value.slice(0, MAX_PROFILE_NAME_LENGTH);
    };

    const handlePickPhoto = async () => {
      if (isPickingPhoto) return;

      Keyboard.dismiss();

      try {
        setIsPickingPhoto(true);
        await pickProfilePhoto();
      } catch (error) {
        logger.error("Failed to pick profile photo:", error);
        Alert.alert(
          t("SettingsModal.profilePhoto.errorTitle"),
          t("SettingsModal.profilePhoto.errorMessage"),
        );
      } finally {
        setIsPickingPhoto(false);
      }
    };

    const handleSave = async () => {
      if (isSaving) return;

      try {
        setIsSaving(true);
        await persistProfileName(nameRef.current.trim());
        onSaved?.();
        dismiss();
      } catch (error) {
        logger.error("Failed to save profile:", error);
        Alert.alert(
          t("SettingsModal.profilePhoto.errorTitle"),
          t("SettingsModal.profilePhoto.errorMessage"),
        );
      } finally {
        setIsSaving(false);
      }
    };

    const handleRemovePhoto = () => {
      Alert.alert(
        t("SettingsModal.profilePhoto.removeTitle"),
        t("SettingsModal.profilePhoto.removeMessage"),
        [
          {
            text: t("SettingsModal.profilePhoto.cancel"),
            style: "cancel",
          },
          {
            text: t("SettingsModal.profilePhoto.remove"),
            style: "destructive",
            onPress: () => {
              void removeProfilePhoto().catch((error) => {
                logger.error("Failed to delete profile photo:", error);
                Alert.alert(
                  t("SettingsModal.profilePhoto.errorTitle"),
                  t("SettingsModal.profilePhoto.errorMessage"),
                );
              });
            },
          },
        ],
      );
    };

    return (
      <BottomSheetModal
        ref={bottomSheetModalRef}
        index={0}
        topInset={insets.top}
        handleComponent={null}
        enablePanDownToClose={true}
        keyboardBehavior="interactive"
        android_keyboardInputMode="adjustResize"
        backdropComponent={(props) => (
          <BottomSheetBackdrop
            {...props}
            disappearsOnIndex={-1}
            appearsOnIndex={0}
            opacity={0.6}
          />
        )}
        backgroundStyle={{
          backgroundColor: colors.background,
          borderTopWidth: 0.3,
          borderTopColor: colors.border,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
        }}
      >
        <BottomSheetScrollView
          contentContainerStyle={[
            styles.sheetContent,
            { paddingBottom: responsiveSize(20, 22, 24) + insets.bottom },
          ]}
          keyboardShouldPersistTaps="handled"
        >
          <SheetHeader
            title={t("SettingsModal.profilePhoto.sheetTitle")}
            subtitle={t("SettingsModal.profilePhoto.sheetSubtitle")}
            action="back"
            onAction={dismiss}
          />

          <View style={styles.sheetBody}>
            <TouchableOpacity
              style={styles.photoPreviewContainer}
              activeOpacity={0.8}
              onPress={() => void handlePickPhoto()}
              disabled={isPickingPhoto}
            >
              <View style={styles.photoPreviewWrapper}>
                <ProfileAvatar
                  size={responsiveSize(84, 84, 84)}
                  color={colors.textSecondary}
                />

                {isPickingPhoto && (
                  <View style={styles.photoLoadingOverlay}>
                    <ActivityIndicator size="small" color="#ffffff" />
                  </View>
                )}
              </View>

              <View style={styles.cameraBadge}>
                <FontAwesome6
                  name="camera"
                  size={14}
                  color={colors.primaryContrast}
                />
              </View>
            </TouchableOpacity>

            <Text style={styles.photoInputLabel}>
              {t("SettingsModal.profilePhoto.nameLabel")}
            </Text>
            <TextInput
              key={inputKey}
              style={styles.profileNameInput}
              defaultValue={initialName}
              onChangeText={handleNameChange}
              placeholder={t("ProfileScreen.namePlaceholder")}
              placeholderTextColor={colors.textTertiary}
              maxLength={MAX_PROFILE_NAME_LENGTH}
              returnKeyType="done"
              autoCorrect={false}
              selectionColor={colors.textPrimary}
              onSubmitEditing={() => void handleSave()}
            />

            <TouchableOpacity
              style={styles.choosePhotoButton}
              activeOpacity={0.8}
              onPress={() => void handleSave()}
              disabled={isSaving}
            >
              {isSaving ? (
                <ActivityIndicator
                  size="small"
                  color={colors.primaryContrast}
                />
              ) : (
                <Text style={styles.choosePhotoButtonText}>
                  {t("SettingsModal.profilePhoto.save")}
                </Text>
              )}
            </TouchableOpacity>

            {photoUri && (
              <TouchableOpacity
                style={styles.deleteButton}
                activeOpacity={0.75}
                onPress={handleRemovePhoto}
              >
                <GallerySlash variant="Bold" size={18} color="#ffffff" />
                <Text style={styles.deleteButtonText}>
                  {t("SettingsModal.profilePhoto.remove")}
                </Text>
              </TouchableOpacity>
            )}
          </View>
        </BottomSheetScrollView>
      </BottomSheetModal>
    );
  },
);

interface SettingsModalProps {
  onClose: () => void;
  onSave?: () => void;
}

export type SettingsModalRef = {
  present: () => void;
  dismiss: () => void;
};

const SettingsModal = forwardRef<SettingsModalRef, SettingsModalProps>(
  ({ onClose, onSave }, ref) => {
    const { t } = useTranslation();
    const { colors } = useTheme();
    const { mode, setMode } = useThemeMode();
    const styles = useThemedStyles(makeStyles);
    const bottomSheetModalRef = React.useRef<BottomSheetModal>(null);
    const insets = useSafeAreaInsets();
    const [currentLanguage, setCurrentLanguage] = useState(i18n.language);
    const [selectedLanguage, setSelectedLanguage] = useState(
      i18n.language === "es" ? "Español" : "English",
    );
    const { measurementSystem, setMeasurementSystem } = usePreferences();
    const [selectedMetric, setSelectedMetric] = useState(
      measurementSystem === "metric"
        ? t("SettingsModal.settings.changeMetric.metric")
        : t("SettingsModal.settings.changeMetric.imperial"),
    );
    const appVersion = Constants.expoConfig?.version;
    const platformName =
      Platform.OS === "ios"
        ? "iOS"
        : Platform.OS === "android"
          ? "Android"
          : "Web";

    const creditSheetRef = React.useRef<BottomSheetModal>(null);
    const languageSheetRef = React.useRef<BottomSheetModal>(null);
    const metricSheetRef = React.useRef<BottomSheetModal>(null);
    const appearanceSheetRef = React.useRef<BottomSheetModal>(null);
    const profileSheetRef = React.useRef<ProfileEditSheetRef>(null);
    const dataBackupSheetRef = React.useRef<DataBackupSheetRef>(null);

    const openCredits = () => {
      creditSheetRef.current?.present();
    };

    const openLanguage = () => {
      languageSheetRef.current?.present();
    };

    const openMetric = () => {
      metricSheetRef.current?.present();
    };

    const openAppearance = () => {
      appearanceSheetRef.current?.present();
    };

    const appearanceLabel =
      mode === "light"
        ? t("SettingsModal.settings.appearance.light")
        : mode === "dark"
          ? t("SettingsModal.settings.appearance.dark")
          : t("SettingsModal.settings.appearance.system");

    const appearanceOptions = [
      {
        value: "light" as const,
        label: t("SettingsModal.settings.appearance.light"),
        description: t("SettingsModal.settings.appearance.lightDescription"),
        icon: "sunny-outline" as const,
      },
      {
        value: "dark" as const,
        label: t("SettingsModal.settings.appearance.dark"),
        description: t("SettingsModal.settings.appearance.darkDescription"),
        icon: "moon-outline" as const,
      },
      {
        value: "system" as const,
        label: t("SettingsModal.settings.appearance.system"),
        description: t("SettingsModal.settings.appearance.systemDescription"),
        icon: "phone-portrait-outline" as const,
      },
    ];

    const openDataBackup = () => {
      dataBackupSheetRef.current?.present();
    };

    const showLanguageSelector = () => {
      openLanguage();
    };

    const showMetricSelector = () => {
      openMetric();
    };

    const handleSheetChanges = useCallback(
      (index: number) => {
        if (index === -1) {
          onClose();
        }
      },
      [onClose],
    );

    const handleRateApp = async () => {
      const packageName = "com.mati_mlttn.DooIt";

      const marketUrl = `market://details?id=${packageName}`;
      const webUrl = `https://play.google.com/store/apps/details?id=${packageName}`;

      try {
        const supported = await Linking.canOpenURL(marketUrl);
        await Linking.openURL(supported ? marketUrl : webUrl);
      } catch {
        await Linking.openURL(webUrl);
      }
    };

    useEffect(() => {
      const loadLanguage = async () => {
        try {
          const savedLang = await AsyncStorage.getItem(
            STORAGE_KEYS.userLanguage,
          );
          if (savedLang) {
            setCurrentLanguage(savedLang);
            setSelectedLanguage(savedLang === "es" ? "Español" : "English");
          }
        } catch (error) {
          logger.error("Error loading language:", error);
        }
      };
      loadLanguage();
    }, []);

    const handleLanguageSelect = (language: string) => {
      setSelectedLanguage(language);
    };

    const handleMetricSelect = (metric: string) => {
      setSelectedMetric(metric);
    };

    const saveLanguageFromSheet = async () => {
      const langCode = selectedLanguage === "Español" ? "es" : "en";

      if (langCode !== currentLanguage) {
        try {
          await i18n.changeLanguage(langCode);
          await AsyncStorage.setItem(STORAGE_KEYS.userLanguage, langCode);
          setCurrentLanguage(langCode);
        } catch (error) {
          logger.error("Error saving language:", error);
        }
      }

      languageSheetRef.current?.dismiss();
    };

    const saveMetricFromSheet = async () => {
      const system =
        selectedMetric === t("SettingsModal.settings.changeMetric.metric")
          ? "metric"
          : "imperial";

      await setMeasurementSystem(system);
      metricSheetRef.current?.dismiss();
    };

    const handleClose = () => {
      setSelectedLanguage(currentLanguage === "es" ? "Español" : "English");
      bottomSheetModalRef.current?.dismiss();
    };

    useImperativeHandle(ref, () => ({
      present: () => {
        bottomSheetModalRef.current?.present();
      },
      dismiss: () => {
        bottomSheetModalRef.current?.dismiss();
      },
    }));

    return (
      <>
        <BottomSheetModal
          ref={bottomSheetModalRef}
          index={0}
          topInset={insets.top}
          handleComponent={null}
          enablePanDownToClose={true}
          onChange={handleSheetChanges}
          backdropComponent={(props) => (
            <BottomSheetBackdrop
              {...props}
              disappearsOnIndex={-1}
              appearsOnIndex={0}
              opacity={0.6}
            />
          )}
          backgroundStyle={{
            backgroundColor: colors.background,
            borderTopWidth: 0.3,
            borderTopColor: colors.border,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
          }}
        >
          <BottomSheetScrollView
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.contentContainer,
              { paddingBottom: responsiveSize(16, 18, 18) + insets.bottom },
            ]}
            nestedScrollEnabled={true}
          >
            <SheetHeader
              title={t("SettingsModal.headerTitle")}
              subtitle={t("SettingsModal.headerSubtitle")}
              action="close"
              onAction={handleClose}
            />

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>
                {t("SettingsModal.sections.app")}
              </Text>
              <View style={styles.settingsGroup}>
                <TouchableOpacity
                  style={styles.simpleSettingCard}
                  onPress={() => profileSheetRef.current?.present()}
                  activeOpacity={0.7}
                >
                  <View style={styles.simpleIconContainer}>
                    <User size={20} color={colors.textPrimary} variant="Bold" />
                  </View>
                  <View style={styles.simpleSettingContent}>
                    <Text style={styles.simpleSettingTitle}>
                      {t("SettingsModal.profilePhoto.title")}
                    </Text>
                    <Text style={styles.simpleSettingDescription}>
                      {t("SettingsModal.profilePhoto.description")}
                    </Text>
                  </View>
                  <View style={styles.languageValueContainer}>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={colors.textTertiary}
                    />
                  </View>
                </TouchableOpacity>

                <View style={styles.settingDivider} />

                <TouchableOpacity
                  style={styles.simpleSettingCard}
                  onPress={showLanguageSelector}
                  activeOpacity={0.7}
                >
                  <View style={styles.simpleIconContainer}>
                    <Ionicons
                      name="language"
                      size={20}
                      color={colors.textPrimary}
                    />
                  </View>
                  <View style={styles.simpleSettingContent}>
                    <Text style={styles.simpleSettingTitle}>
                      {t("SettingsModal.settings.changeLanguage.title")}
                    </Text>
                  </View>
                  <View style={styles.languageValueContainer}>
                    <Text style={styles.languageValue}>{selectedLanguage}</Text>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={colors.textTertiary}
                    />
                  </View>
                </TouchableOpacity>

                <View style={styles.settingDivider} />

                <TouchableOpacity
                  style={styles.simpleSettingCard}
                  onPress={showMetricSelector}
                  activeOpacity={0.7}
                >
                  <View style={styles.simpleIconContainer}>
                    <RulerPen
                      size={20}
                      color={colors.textPrimary}
                      variant="Bold"
                    />
                  </View>
                  <View style={styles.simpleSettingContent}>
                    <Text style={styles.simpleSettingTitle}>
                      {t("SettingsModal.settings.changeMetric.title")}
                    </Text>
                  </View>
                  <View style={styles.languageValueContainer}>
                    <Text
                      style={styles.languageValue}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {selectedMetric}
                    </Text>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={colors.textTertiary}
                    />
                  </View>
                </TouchableOpacity>

                <View style={styles.settingDivider} />

                <TouchableOpacity
                  style={styles.simpleSettingCard}
                  onPress={openAppearance}
                  activeOpacity={0.7}
                >
                  <View style={styles.simpleIconContainer}>
                    <Ionicons
                      name="color-palette"
                      size={20}
                      color={colors.textPrimary}
                    />
                  </View>
                  <View style={styles.simpleSettingContent}>
                    <Text style={styles.simpleSettingTitle}>
                      {t("SettingsModal.settings.appearance.title")}
                    </Text>
                  </View>
                  <View style={styles.languageValueContainer}>
                    <Text
                      style={styles.languageValue}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {appearanceLabel}
                    </Text>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={colors.textTertiary}
                    />
                  </View>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>
                {t("SettingsModal.sections.data")}
              </Text>

              <View style={styles.settingsGroup}>
                <TouchableOpacity
                  style={styles.simpleSettingCard}
                  onPress={openDataBackup}
                  activeOpacity={0.7}
                >
                  <View style={styles.simpleIconContainer}>
                    <ArchiveBox
                      size={20}
                      color={colors.textPrimary}
                      variant="Bold"
                    />
                  </View>
                  <View style={styles.simpleSettingContent}>
                    <Text style={styles.simpleSettingTitle}>
                      {t("SettingsModal.backup.title")}
                    </Text>
                    <Text style={styles.simpleSettingDescription}>
                      {t("SettingsModal.backup.subtitle")}
                    </Text>
                  </View>
                  <View style={styles.languageValueContainer}>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={colors.textTertiary}
                    />
                  </View>
                </TouchableOpacity>

                <View style={styles.settingDivider} />

                <TouchableOpacity
                  style={styles.simpleSettingCard}
                  activeOpacity={0.7}
                  onPress={() =>
                    Linking.openURL(
                      "https://app.notion.com/p/Privacy-Policy-Doo-It-2ae0fe38e5c78041abd7f3269a35583f?source=copy_link",
                    )
                  }
                >
                  <View style={styles.simpleIconContainer}>
                    <ShieldSecurity
                      size={20}
                      color={colors.textPrimary}
                      variant="Bold"
                    />
                  </View>
                  <View style={styles.simpleSettingContent}>
                    <Text style={styles.simpleSettingTitle}>
                      {t("SettingsModal.privacy.title")}
                    </Text>
                    <Text style={styles.simpleSettingDescription}>
                      {t("SettingsModal.privacy.description")}
                    </Text>
                  </View>
                  <View style={styles.languageValueContainer}>
                    <Ionicons
                      name="open-outline"
                      size={16}
                      color={colors.textTertiary}
                    />
                  </View>
                </TouchableOpacity>
              </View>
            </View>

            <View style={styles.section}>
              <Text style={styles.sectionTitle}>
                {t("SettingsModal.sections.about")}
              </Text>
              <View style={styles.settingsGroup}>
                <TouchableOpacity
                  style={styles.simpleSettingCard}
                  activeOpacity={0.7}
                  onPress={handleRateApp}
                >
                  <View style={styles.simpleIconContainer}>
                    <Octicons
                      name="star-fill"
                      size={20}
                      color={colors.textPrimary}
                    />
                  </View>
                  <View style={styles.simpleSettingContent}>
                    <Text style={styles.simpleSettingTitle}>
                      {t("SettingsModal.settings.rateApp.title")}
                    </Text>
                    <Text style={styles.simpleSettingDescription}>
                      {t("SettingsModal.settings.rateApp.description")}
                    </Text>
                  </View>
                  <View style={styles.languageValueContainer}>
                    <Ionicons
                      name="open-outline"
                      size={16}
                      color={colors.textTertiary}
                    />
                  </View>
                </TouchableOpacity>

                <View style={styles.settingDivider} />

                <TouchableOpacity
                  style={styles.simpleSettingCard}
                  onPress={openCredits}
                  activeOpacity={0.7}
                >
                  <View style={styles.simpleIconContainer}>
                    <Profile2User
                      size={20}
                      color={colors.textPrimary}
                      variant="Bold"
                    />
                  </View>
                  <View style={styles.simpleSettingContent}>
                    <Text style={styles.simpleSettingTitle}>
                      {t("SettingsModal.creditsSummary.title")}
                    </Text>
                    <Text style={styles.simpleSettingDescription}>
                      {t("SettingsModal.creditsSummary.description")}
                    </Text>
                  </View>
                  <View style={styles.languageValueContainer}>
                    <Ionicons
                      name="chevron-forward"
                      size={16}
                      color={colors.textTertiary}
                    />
                  </View>
                </TouchableOpacity>
              </View>

              <View style={styles.versionCard}>
                <Image
                  source={require("../assets/icons/spark-logo.png")}
                  style={styles.versionLogo}
                />
                <View style={styles.versionTextContainer}>
                  <Text style={styles.versionName}>doit</Text>
                  <Text style={styles.versionMeta}>
                    {t("SettingsModal.version.versionLabel", {
                      version: appVersion,
                    })}
                    {/*
                    {" · "}
                    {t("SettingsModal.version.buildLabel", {
                      build: BUILD_NUMBER,
                    })}
                    */}
                  </Text>
                </View>
                <View style={styles.platformBadge}>
                  <Text style={{ color: colors.success }}>•</Text>
                  <Text style={styles.platformBadgeText}>{platformName}</Text>
                </View>
              </View>
            </View>
          </BottomSheetScrollView>
        </BottomSheetModal>

        {/* Credits */}
        <BottomSheetModal
          ref={creditSheetRef}
          index={0}
          topInset={insets.top}
          handleComponent={null}
          enablePanDownToClose={true}
          backdropComponent={(props) => (
            <BottomSheetBackdrop
              {...props}
              disappearsOnIndex={-1}
              appearsOnIndex={0}
              opacity={0.6}
            />
          )}
          backgroundStyle={{
            backgroundColor: colors.background,
            borderTopWidth: 0.3,
            borderTopColor: colors.border,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
          }}
        >
          <BottomSheetScrollView
            contentContainerStyle={[
              styles.sheetContent,
              { paddingBottom: responsiveSize(20, 22, 24) + insets.bottom },
            ]}
          >
            <SheetHeader
              title={t("SettingsModal.credits.modal.title")}
              subtitle={t("SettingsModal.credits.modal.subtitle")}
              action="back"
              onAction={() => creditSheetRef.current?.dismiss()}
            />

            <View style={styles.sheetBody}>
              <Text style={styles.sectionTitle}>
                {t("SettingsModal.credits.modal.resourcesTitle")}
              </Text>

              <View style={styles.creditsGroup}>
                <TouchableOpacity
                  style={styles.creditItem}
                  onPress={() =>
                    Linking.openURL(
                      "https://github.com/yuhonas/free-exercise-db",
                    )
                  }
                  activeOpacity={0.7}
                >
                  <View style={styles.creditIconContainer}>
                    <AntDesign
                      name="github"
                      size={22}
                      color={colors.textPrimary}
                    />
                  </View>
                  <View style={styles.creditTextContainer}>
                    <Text style={styles.creditTitle}>
                      {t("SettingsModal.credits.modal.exerciseDatabase.title")}
                    </Text>
                    <Text style={styles.creditDescription}>
                      {t(
                        "SettingsModal.credits.modal.exerciseDatabase.description",
                      )}
                    </Text>
                  </View>
                  <Ionicons
                    name="open-outline"
                    size={17}
                    color={colors.textTertiary}
                  />
                </TouchableOpacity>

                <View style={styles.creditDivider} />

                <TouchableOpacity
                  style={styles.creditItem}
                  onPress={() => Linking.openURL("https://icons.expo.fyi/")}
                  activeOpacity={0.7}
                >
                  <View style={styles.creditIconContainer}>
                    <FontAwesome6
                      name="react"
                      size={21}
                      color={colors.textPrimary}
                    />
                  </View>
                  <View style={styles.creditTextContainer}>
                    <Text style={styles.creditTitle}>
                      {t("SettingsModal.credits.modal.expoIcons.title")}
                    </Text>
                    <Text style={styles.creditDescription}>
                      {t("SettingsModal.credits.modal.expoIcons.description")}
                    </Text>
                  </View>
                  <Ionicons
                    name="open-outline"
                    size={17}
                    color={colors.textTertiary}
                  />
                </TouchableOpacity>

                <View style={styles.creditDivider} />

                <TouchableOpacity
                  style={styles.creditItem}
                  onPress={() =>
                    Linking.openURL("https://www.flaticon.es/autores/leremy")
                  }
                  activeOpacity={0.7}
                >
                  <View style={styles.creditIconContainer}>
                    <Image
                      source={require("@/assets/images/flaticon.png")}
                      resizeMode="contain"
                      style={styles.flatIcon}
                    />
                  </View>
                  <View style={styles.creditTextContainer}>
                    <Text style={styles.creditTitle}>
                      {t("SettingsModal.credits.modal.cardioIcons.title")}
                    </Text>
                    <Text style={styles.creditDescription}>
                      {t("SettingsModal.credits.modal.cardioIcons.description")}
                    </Text>
                  </View>
                  <Ionicons
                    name="open-outline"
                    size={17}
                    color={colors.textTertiary}
                  />
                </TouchableOpacity>

                <View style={styles.creditDivider} />

                <TouchableOpacity
                  style={styles.creditItem}
                  onPress={() =>
                    Linking.openURL("https://iconsax-react.pages.dev/")
                  }
                  activeOpacity={0.7}
                >
                  <View style={styles.creditIconContainer}>
                    <FontAwesome6
                      name="shapes"
                      size={20}
                      color={colors.textPrimary}
                    />
                  </View>
                  <View style={styles.creditTextContainer}>
                    <Text style={styles.creditTitle}>
                      {t("SettingsModal.credits.modal.iconsax.title")}
                    </Text>
                    <Text style={styles.creditDescription}>
                      {t("SettingsModal.credits.modal.iconsax.description")}
                    </Text>
                  </View>
                  <Ionicons
                    name="open-outline"
                    size={17}
                    color={colors.textTertiary}
                  />
                </TouchableOpacity>
              </View>
            </View>
          </BottomSheetScrollView>
        </BottomSheetModal>

        {/* Language Selection */}
        <BottomSheetModal
          ref={languageSheetRef}
          index={0}
          topInset={insets.top}
          handleComponent={null}
          enablePanDownToClose={true}
          backdropComponent={(props) => (
            <BottomSheetBackdrop
              {...props}
              disappearsOnIndex={-1}
              appearsOnIndex={0}
              opacity={0.6}
            />
          )}
          backgroundStyle={{
            backgroundColor: colors.background,
            borderTopWidth: 0.3,
            borderTopColor: colors.border,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
          }}
        >
          <BottomSheetScrollView
            contentContainerStyle={[
              styles.sheetContent,
              { paddingBottom: responsiveSize(20, 22, 24) + insets.bottom },
            ]}
          >
            <SheetHeader
              title={t("SettingsModal.settings.changeLanguage.title")}
              subtitle={t("SettingsModal.settings.changeLanguage.subtitle")}
              action="back"
              onAction={() => languageSheetRef.current?.dismiss()}
            />

            <View style={styles.sheetBody}>
              <TouchableOpacity
                style={[
                  styles.languageModalOption,
                  selectedLanguage === "Español" &&
                    styles.selectedLanguageModalOption,
                ]}
                onPress={() => handleLanguageSelect("Español")}
              >
                <Image
                  source={require("../assets/images/es.png")}
                  style={styles.flagImage}
                />
                <Text style={styles.languageModalText}>Español</Text>
                {selectedLanguage === "Español" && (
                  <FontAwesome6
                    name="check"
                    size={20}
                    color={colors.textPrimary}
                  />
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.languageModalOption,
                  selectedLanguage === "English" &&
                    styles.selectedLanguageModalOption,
                ]}
                onPress={() => handleLanguageSelect("English")}
              >
                <Image
                  source={require("../assets/images/us.png")}
                  style={styles.flagImage}
                />
                <Text style={styles.languageModalText}>English</Text>
                {selectedLanguage === "English" && (
                  <FontAwesome6
                    name="check"
                    size={20}
                    color={colors.textPrimary}
                  />
                )}
              </TouchableOpacity>
            </View>
            <View style={styles.buttonsContainer}>
              <TouchableOpacity
                style={styles.saveButton}
                onPress={saveLanguageFromSheet}
              >
                <Text style={styles.saveButtonText}>
                  {t("SettingsModal.buttons.save")}
                </Text>
              </TouchableOpacity>
            </View>
          </BottomSheetScrollView>
        </BottomSheetModal>

        {/* Metric Selection */}
        <BottomSheetModal
          ref={metricSheetRef}
          index={0}
          topInset={insets.top}
          handleComponent={null}
          enablePanDownToClose={true}
          backdropComponent={(props) => (
            <BottomSheetBackdrop
              {...props}
              disappearsOnIndex={-1}
              appearsOnIndex={0}
              opacity={0.6}
            />
          )}
          backgroundStyle={{
            backgroundColor: colors.background,
            borderTopWidth: 0.3,
            borderTopColor: colors.border,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
          }}
        >
          <BottomSheetScrollView
            contentContainerStyle={[
              styles.sheetContent,
              { paddingBottom: responsiveSize(20, 22, 24) + insets.bottom },
            ]}
          >
            <SheetHeader
              title={t("SettingsModal.settings.changeMetric.title")}
              subtitle={t("SettingsModal.settings.changeMetric.subtitle")}
              action="back"
              onAction={() => metricSheetRef.current?.dismiss()}
            />

            <View style={styles.sheetBody}>
              <TouchableOpacity
                style={[
                  styles.languageModalOption,
                  selectedMetric ===
                    t("SettingsModal.settings.changeMetric.metric") &&
                    styles.selectedLanguageModalOption,
                ]}
                onPress={() =>
                  handleMetricSelect(
                    t("SettingsModal.settings.changeMetric.metric"),
                  )
                }
              >
                <Image
                  source={require("../assets/images/world.png")}
                  style={styles.flagImage}
                />
                <Text style={styles.languageModalText}>
                  {t("SettingsModal.settings.changeMetric.metric")}
                </Text>
                {selectedMetric ===
                  t("SettingsModal.settings.changeMetric.metric") && (
                  <FontAwesome6
                    name="check"
                    size={20}
                    color={colors.textPrimary}
                  />
                )}
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.languageModalOption,
                  selectedMetric ===
                    t("SettingsModal.settings.changeMetric.imperial") &&
                    styles.selectedLanguageModalOption,
                ]}
                onPress={() =>
                  handleMetricSelect(
                    t("SettingsModal.settings.changeMetric.imperial"),
                  )
                }
              >
                <Image
                  source={require("../assets/images/us.png")}
                  style={styles.flagImage}
                />
                <Text style={styles.languageModalText}>
                  {t("SettingsModal.settings.changeMetric.imperial")}
                </Text>
                {selectedMetric ===
                  t("SettingsModal.settings.changeMetric.imperial") && (
                  <FontAwesome6
                    name="check"
                    size={20}
                    color={colors.textPrimary}
                  />
                )}
              </TouchableOpacity>
            </View>
            <View style={styles.buttonsContainer}>
              <TouchableOpacity
                style={styles.saveButton}
                onPress={saveMetricFromSheet}
              >
                <Text style={styles.saveButtonText}>
                  {t("SettingsModal.buttons.save")}
                </Text>
              </TouchableOpacity>
            </View>
          </BottomSheetScrollView>
        </BottomSheetModal>

        {/* Appearance Selection */}
        <BottomSheetModal
          ref={appearanceSheetRef}
          index={0}
          topInset={insets.top}
          enablePanDownToClose={true}
          handleComponent={null}
          backdropComponent={(props) => (
            <BottomSheetBackdrop
              {...props}
              disappearsOnIndex={-1}
              appearsOnIndex={0}
              opacity={0.6}
            />
          )}
          backgroundStyle={{
            backgroundColor: colors.background,
            borderTopWidth: 0.3,
            borderTopColor: colors.border,
            borderTopLeftRadius: 24,
            borderTopRightRadius: 24,
          }}
        >
          <BottomSheetScrollView
            contentContainerStyle={[
              styles.sheetContent,
              { paddingBottom: responsiveSize(20, 22, 24) + insets.bottom },
            ]}
          >
            <SheetHeader
              title={t("SettingsModal.settings.appearance.title")}
              subtitle={t("SettingsModal.settings.appearance.subtitle")}
              action="back"
              onAction={() => appearanceSheetRef.current?.dismiss()}
            />

            <View style={styles.sheetBody}>
              {appearanceOptions.map((option) => {
                const isSelected = mode === option.value;

                return (
                  <TouchableOpacity
                    key={option.value}
                    style={[
                      styles.languageModalOption,
                      isSelected && styles.selectedLanguageModalOption,
                    ]}
                    onPress={() => void setMode(option.value)}
                    activeOpacity={0.7}
                  >
                    <View style={styles.appearanceIconContainer}>
                      <Ionicons
                        name={option.icon}
                        size={20}
                        color={colors.textPrimary}
                      />
                    </View>
                    <View style={styles.appearanceTextContainer}>
                      <Text style={styles.appearanceTitle}>{option.label}</Text>
                      <Text style={styles.appearanceDescription}>
                        {option.description}
                      </Text>
                    </View>
                    {isSelected && (
                      <FontAwesome6
                        name="check"
                        size={20}
                        color={colors.textPrimary}
                      />
                    )}
                  </TouchableOpacity>
                );
              })}
            </View>
          </BottomSheetScrollView>
        </BottomSheetModal>

        <ProfileEditSheet ref={profileSheetRef} onSaved={onSave} />

        <DataBackupSheet ref={dataBackupSheetRef} onImported={onSave} />
      </>
    );
  },
);

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    contentContainer: {
      width: "100%",
      maxWidth: 760,
      alignSelf: "center",
      paddingHorizontal: responsiveSize(12, 16, 24),
      paddingTop: responsiveSize(30, 30, 35),
    },
    headerContainer: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: responsiveSize(16, 22, 26),
    },
    headerActionButton: {
      width: responsiveSize(36, 40, 44),
      height: responsiveSize(36, 40, 44),
      borderRadius: 24,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: "center",
      justifyContent: "center",
      shadowColor: c.shadow,
      elevation: 20,
    },
    headerTitleContainer: {
      flex: 1,
      alignItems: "center",
      paddingHorizontal: responsiveSize(6, 8, 10),
    },
    headerTitle: {
      color: c.textPrimary,
      fontSize: responsiveSize(19, 22, 26),
      fontFamily: "Manrope-SemiBold",
      textAlign: "center",
    },
    headerSubtitle: {
      color: c.textTertiary,
      fontSize: responsiveSize(10, 12, 13),
      fontFamily: "Manrope-Regular",
      lineHeight: responsiveSize(14, 16, 18),
      textAlign: "center",
      marginTop: responsiveSize(1, 2, 2),
    },
    headerSpacer: {
      width: responsiveSize(36, 40, 44),
    },
    section: {
      marginTop: responsiveSize(12, 16, 20),
    },
    sectionTitle: {
      color: c.textTertiary,
      fontSize: responsiveSize(12, 13, 14),
      fontFamily: "Manrope-SemiBold",
      marginLeft: responsiveSize(4, 5, 6),
      marginBottom: responsiveSize(7, 8, 9),
      letterSpacing: 0.25,
    },
    settingCard: {
      borderRadius: 15,
      padding: 16,
      flexDirection: "row",
      alignItems: "center",
    },
    iconContainer: {
      width: 40,
      height: 40,
      borderRadius: 20,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    settingCardContent: {
      flex: 1,
    },
    settingCardTitle: {
      color: c.textPrimary,
      fontSize: 16,
      fontFamily: "Manrope-SemiBold",
      marginBottom: 2,
    },
    notificationTextContainer: {
      flex: 1,
      paddingRight: 8,
    },
    settingCardDescription: {
      color: c.textSecondary,
      fontSize: 14,
      fontFamily: "Manrope-Regular",
    },
    languageContainer: {
      backgroundColor: c.surfaceMuted,
      justifyContent: "center",
      borderRadius: 12,
      padding: 8,
    },
    languageOption: {
      flexDirection: "row",
      alignItems: "center",
      padding: 12,
      borderRadius: 8,
    },
    selectedLanguageOption: {
      backgroundColor: c.surfaceMuted,
    },
    flagImage: {
      width: 26,
      height: 26,
      marginRight: 12,
      borderRadius: 12,
    },
    languageText: {
      color: c.textPrimary,
      fontSize: 15,
      fontFamily: "Manrope-Medium",
      flex: 1,
    },
    simpleSettingCard: {
      flexDirection: "row",
      alignItems: "center",
      minHeight: responsiveSize(58, 62, 66),
      paddingHorizontal: responsiveSize(12, 14, 16),
      paddingVertical: responsiveSize(9, 10, 11),
    },
    settingsGroup: {
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
      overflow: "hidden",
    },
    settingDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: c.divider,
      marginLeft: responsiveSize(60, 66, 72),
    },
    simpleIconContainer: {
      width: responsiveSize(36, 38, 40),
      height: responsiveSize(36, 38, 40),
      borderRadius: responsiveSize(10, 11, 12),
      backgroundColor: c.surfaceMuted,
      justifyContent: "center",
      alignItems: "center",
      marginRight: responsiveSize(10, 12, 14),
    },
    simpleSettingContent: {
      flex: 1,
    },
    simpleSettingTitle: {
      color: c.textPrimary,
      fontSize: responsiveSize(14, 15, 16),
      fontFamily: "Manrope-SemiBold",
    },
    simpleSettingDescription: {
      color: c.textTertiary,
      fontSize: responsiveSize(10, 11, 12),
      fontFamily: "Manrope-Regular",
      lineHeight: responsiveSize(14, 15, 17),
      marginTop: 2,
      paddingRight: responsiveSize(6, 8, 10),
    },
    languageValueContainer: {
      flexDirection: "row",
      alignItems: "center",
      flexShrink: 1,
    },
    languageValue: {
      color: c.textTertiary,
      fontSize: responsiveSize(12, 13, 14),
      fontFamily: "Manrope-Regular",
      marginRight: responsiveSize(5, 6, 8),
      flexShrink: 1,
    },
    creditsContainer: {
      backgroundColor: c.surfaceMuted,
      borderRadius: 15,
      padding: 16,
      borderWidth: 1,
      borderColor: c.border,
    },
    creditsText: {
      color: c.textSecondary,
      fontSize: 14,
      fontFamily: "Manrope-Regular",
      marginBottom: 8,
    },
    creditsLink: {
      color: c.link,
      fontSize: 14,
      fontFamily: "Manrope-Regular",
    },
    buttonsContainer: {
      marginTop: responsiveSize(12, 14, 16),
    },
    saveButton: {
      backgroundColor: c.primary,
      borderRadius: 30,
      paddingVertical: responsiveSize(13, 15, 16),
      alignItems: "center",
    },
    saveButtonText: {
      color: c.primaryContrast,
      fontSize: 16,
      fontFamily: "Manrope-SemiBold",
    },
    versionCard: {
      flexDirection: "row",
      alignItems: "center",
      borderRadius: responsiveSize(14, 16, 18),
      padding: responsiveSize(12, 14, 16),
      marginTop: responsiveSize(10, 12, 14),
    },
    versionLogo: {
      width: responsiveSize(42, 46, 50),
      height: responsiveSize(42, 46, 50),
      borderRadius: responsiveSize(11, 12, 14),
    },
    versionTextContainer: {
      flex: 1,
      marginLeft: responsiveSize(10, 12, 14),
      paddingRight: responsiveSize(6, 8, 10),
    },
    versionName: {
      color: c.textPrimary,
      fontSize: responsiveSize(15, 16, 17),
      fontFamily: "Poppins-Bold",
      includeFontPadding: false,
    },
    versionMeta: {
      color: c.textTertiary,
      fontSize: responsiveSize(10, 11, 12),
      fontFamily: "Manrope-Regular",
      includeFontPadding: false,
    },
    platformBadge: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surfaceMuted,
      borderRadius: 20,
      paddingHorizontal: responsiveSize(8, 10, 12),
      paddingVertical: responsiveSize(4, 5, 6),
      gap: 4,
    },
    platformBadgeText: {
      color: c.textSecondary,
      fontSize: responsiveSize(10, 11, 12),
      fontFamily: "Manrope-SemiBold",
      includeFontPadding: false,
    },
    releaseNotesLink: {
      color: "rgba(0, 119, 255, 0.5)",
      fontSize: 16,
      fontFamily: "Manrope-Medium",
    },
    copyright: {
      color: c.textTertiary,
      fontSize: 14,
      fontFamily: "Manrope-Regular",
      textAlign: "center",
      marginBottom: 16,
    },
    floatingIconsContainer: {
      position: "absolute",
      width: "100%",
      height: "100%",
      zIndex: 0,
    },
    floatingIcon: {
      position: "absolute",
      width: 40,
      height: 40,
      borderRadius: 20,
      justifyContent: "center",
      alignItems: "center",
      opacity: 0.6,
    },
    sheetContent: {
      width: "100%",
      maxWidth: 760,
      alignSelf: "center",
      paddingHorizontal: responsiveSize(12, 16, 24),
      paddingTop: responsiveSize(30, 35, 35),
    },
    sheetBody: {
      width: "100%",
    },
    creditsGroup: {
      backgroundColor: c.surface,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: c.border,
      overflow: "hidden",
    },
    creditItem: {
      flexDirection: "row",
      alignItems: "center",
      minHeight: responsiveSize(72, 78, 84),
      paddingHorizontal: responsiveSize(12, 14, 16),
      paddingVertical: responsiveSize(10, 12, 14),
    },
    creditIconContainer: {
      width: responsiveSize(36, 38, 40),
      height: responsiveSize(36, 38, 40),
      borderRadius: responsiveSize(10, 11, 12),
      backgroundColor: c.surfaceMuted,
      alignItems: "center",
      justifyContent: "center",
      marginRight: responsiveSize(10, 12, 14),
    },
    creditDivider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: c.divider,
      marginLeft: responsiveSize(60, 66, 72),
    },
    flatIcon: {
      tintColor: c.textPrimary,
      width: responsiveSize(19, 21, 22),
      height: responsiveSize(19, 21, 22),
    },
    creditTextContainer: {
      flex: 1,
      paddingRight: responsiveSize(8, 10, 12),
    },
    creditTitle: {
      color: c.textPrimary,
      fontSize: responsiveSize(14, 15, 16),
      fontFamily: "Manrope-SemiBold",
    },
    creditDescription: {
      color: c.textTertiary,
      fontSize: responsiveSize(10, 11, 12),
      fontFamily: "Manrope-Regular",
      lineHeight: responsiveSize(14, 15, 17),
      marginTop: 2,
    },
    // Language Modal Styles
    languageModalOption: {
      flexDirection: "row",
      alignItems: "center",
      minHeight: responsiveSize(58, 62, 66),
      paddingHorizontal: responsiveSize(12, 14, 16),
      paddingVertical: responsiveSize(10, 12, 14),
      backgroundColor: c.inputBackground,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.border,
      marginBottom: responsiveSize(8, 9, 10),
    },
    selectedLanguageModalOption: {
      backgroundColor: c.surfaceMuted,
      borderColor: c.borderStrong,
    },
    appearanceIconContainer: {
      width: responsiveSize(34, 36, 38),
      height: responsiveSize(34, 36, 38),
      borderRadius: responsiveSize(10, 11, 12),
      backgroundColor: c.surfaceMuted,
      alignItems: "center",
      justifyContent: "center",
      marginRight: responsiveSize(10, 12, 14),
    },
    appearanceTextContainer: {
      flex: 1,
    },
    appearanceTitle: {
      color: c.textPrimary,
      fontSize: responsiveSize(14, 15, 16),
      fontFamily: "Manrope-SemiBold",
    },
    appearanceDescription: {
      color: c.textTertiary,
      fontSize: responsiveSize(10, 11, 12),
      fontFamily: "Manrope-Regular",
      marginTop: 2,
    },
    languageModalText: {
      color: c.textPrimary,
      fontSize: 16,
      fontFamily: "Manrope-Regular",
      flex: 1,
      marginLeft: responsiveSize(10, 12, 14),
    },
    paywallContent: {
      paddingTop: 10,
    },
    benefitsList: {
      marginBottom: 24,
    },
    benefitItem: {
      flexDirection: "row",
      alignItems: "flex-start",
      marginBottom: 20,
    },
    benefitIconContainer: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: "rgba(255, 255, 255, 0.15)",
      justifyContent: "center",
      alignItems: "center",
      marginRight: 12,
    },
    benefitTextContainer: {
      flex: 1,
    },
    benefitTitle: {
      color: c.textPrimary,
      fontSize: 16,
      fontFamily: "Manrope-SemiBold",
      marginBottom: 4,
    },
    benefitDescription: {
      color: c.textSecondary,
      fontSize: 13,
      fontFamily: "Manrope-Regular",
      lineHeight: 18,
    },
    subscriptionOptions: {
      marginBottom: 16,
    },
    subscriptionOption: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surfaceMuted,
      borderRadius: 12,
      padding: 16,
      marginBottom: 12,
      borderWidth: 1,
      borderColor: c.border,
    },
    selectedSubscriptionOption: {
      borderColor: c.textPrimary,
      backgroundColor: "rgba(255, 255, 255, 0.05)",
    },
    subscriptionRadio: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 2,
      borderColor: c.textTertiary,
      marginRight: 12,
      justifyContent: "center",
      alignItems: "center",
    },
    subscriptionRadioSelected: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: c.textPrimary,
    },
    subscriptionDetails: {
      flex: 1,
    },
    subscriptionHeader: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 4,
    },
    subscriptionTitle: {
      color: c.textPrimary,
      fontSize: 16,
      fontFamily: "Manrope-SemiBold",
      marginRight: 8,
    },
    discountBadge: {
      backgroundColor: c.danger,
      paddingHorizontal: 8,
      paddingVertical: 2,
      borderRadius: 6,
    },
    discountText: {
      color: "#ffffff",
      fontSize: 11,
      fontFamily: "Manrope-Bold",
    },
    priceContainer: {
      flexDirection: "row",
      alignItems: "center",
    },
    subscriptionPrice: {
      color: c.textSecondary,
      fontSize: 14,
      fontFamily: "Manrope-Regular",
    },
    subscriptionPriceStrikethrough: {
      color: c.textTertiary,
      fontSize: 14,
      fontFamily: "Manrope-Regular",
      textDecorationLine: "line-through",
      marginRight: 8,
    },
    subscribeButton: {
      backgroundColor: c.primary,
      borderRadius: 30,
      paddingVertical: 16,
      alignItems: "center",
      marginTop: 12,
    },
    subscribeButtonText: {
      color: c.primaryContrast,
      fontSize: 16,
      fontFamily: "Manrope-Bold",
    },
    restoreButton: {
      alignItems: "center",
      paddingVertical: 12,
    },
    restoreButtonText: {
      color: c.link,
      fontSize: 15,
      fontFamily: "Manrope-Medium",
    },
    photoPreviewContainer: {
      alignSelf: "center",
      width: responsiveSize(112, 120, 128),
      height: responsiveSize(112, 120, 128),
      marginTop: responsiveSize(8, 10, 12),
    },
    photoPreviewWrapper: {
      width: "100%",
      height: "100%",
      borderRadius: 999,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      alignItems: "center",
      justifyContent: "center",
      overflow: "hidden",
    },
    photoLoadingOverlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(0, 0, 0, 0.45)",
      alignItems: "center",
      justifyContent: "center",
    },
    cameraBadge: {
      position: "absolute",
      right: responsiveSize(4, 5, 6),
      bottom: responsiveSize(4, 5, 6),
      width: responsiveSize(28, 30, 32),
      height: responsiveSize(28, 30, 32),
      borderRadius: 999,
      backgroundColor: c.primary,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: c.background,
    },
    photoInputLabel: {
      color: c.textTertiary,
      fontSize: responsiveSize(12, 13, 14),
      fontFamily: "Manrope-SemiBold",
      marginLeft: responsiveSize(4, 5, 6),
      marginTop: responsiveSize(18, 22, 26),
      marginBottom: responsiveSize(7, 8, 9),
      letterSpacing: 0.25,
    },
    profileNameInput: {
      backgroundColor: c.inputBackground,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.border,
      color: c.textPrimary,
      fontSize: 16,
      fontFamily: "Manrope-Regular",
      paddingHorizontal: responsiveSize(12, 14, 16),
      paddingVertical: responsiveSize(12, 14, 15),
    },
    choosePhotoButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: responsiveSize(6, 8, 10),
      minHeight: responsiveSize(48, 52, 56),
      backgroundColor: c.primary,
      borderRadius: 30,
      marginTop: responsiveSize(16, 20, 24),
    },
    choosePhotoButtonText: {
      color: c.primaryContrast,
      fontSize: 16,
      fontFamily: "Manrope-SemiBold",
    },
    deleteButton: {
      minHeight: responsiveSize(48, 52, 56),
      backgroundColor: c.danger,
      borderRadius: 30,
      gap: 8,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      marginTop: responsiveSize(8, 10, 12),
    },
    deleteButtonText: {
      color: "#ffffff",
      fontSize: responsiveSize(14, 15, 16),
      fontFamily: "Manrope-SemiBold",
    },
  });

export default SettingsModal;
