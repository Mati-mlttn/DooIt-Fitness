import {
  ActivityIndicator,
  Alert,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  Dimensions,
} from "react-native";
import {
  BottomSheetBackdrop,
  BottomSheetModal,
  BottomSheetScrollView,
} from "@gorhom/bottom-sheet";
import { Ionicons, FontAwesome6 } from "@expo/vector-icons";
import React, {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme, useThemedStyles } from "@/components/ThemeProvider";
import { ThemeColors } from "@/constants/theme";
import {
  BACKUP_CATEGORIES,
  BackupError,
  BackupPreview,
  BackupCategory,
  CategorySelection,
  ImportMode,
  createCategorySelection,
  exportBackup,
  importBackup,
  pickBackup,
} from "@/services/BackupService";
import {
  ExportCurve,
  ImportCurve,
  ClipboardText,
  WeightMeter,
} from "iconsax-react-native";

// Get screen dimensions and responsive constants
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

type BackupView = "home" | "export" | "import";

type DataBackupSheetProps = {
  onImported?: () => void;
};

export type DataBackupSheetRef = {
  present: () => void;
  dismiss: () => void;
};

const DataBackupSheet = forwardRef<DataBackupSheetRef, DataBackupSheetProps>(
  ({ onImported }, ref) => {
    const { t } = useTranslation();
    const { colors } = useTheme();
    const styles = useThemedStyles(makeStyles);
    const insets = useSafeAreaInsets();
    const bottomSheetModalRef = useRef<BottomSheetModal>(null);
    const [view, setView] = useState<BackupView>("home");
    const [busy, setBusy] = useState(false);
    const [preview, setPreview] = useState<BackupPreview | null>(null);
    const [importMode, setImportMode] = useState<ImportMode>("merge");
    const [exportSelection, setExportSelection] = useState<CategorySelection>(
      createCategorySelection(true),
    );
    const [importSelection, setImportSelection] = useState<CategorySelection>(
      createCategorySelection(false),
    );

    const resetFlow = useCallback(() => {
      setView("home");
      setBusy(false);
      setPreview(null);
      setImportMode("merge");
      setExportSelection(createCategorySelection(true));
      setImportSelection(createCategorySelection(false));
    }, []);

    useImperativeHandle(ref, () => ({
      present: () => {
        resetFlow();
        bottomSheetModalRef.current?.present();
      },
      dismiss: () => bottomSheetModalRef.current?.dismiss(),
    }));

    const handleSheetChange = useCallback(
      (index: number) => {
        if (index === -1) resetFlow();
      },
      [resetFlow],
    );

    const toggleCategory = (
      category: BackupCategory,
      setter: React.Dispatch<React.SetStateAction<CategorySelection>>,
    ) => {
      setter((current) => ({ ...current, [category]: !current[category] }));
    };

    const categoryTitle = (category: BackupCategory) =>
      t(`SettingsModal.backup.categories.${category}.title`);

    const categoryDescription = (category: BackupCategory) =>
      t(`SettingsModal.backup.categories.${category}.description`);

    const categoryIcon = (category: BackupCategory) => {
      switch (category) {
        case "strengthRoutines":
          return (
            <Image
              source={require("@/assets/icons/strength.png")}
              style={styles.strengthImage}
              resizeMode="contain"
            />
          );
        case "cardioRoutines":
          return (
            <Image
              source={require("@/assets/icons/running-shoes.png")}
              style={styles.cardioImage}
              resizeMode="contain"
            />
          );
        case "workoutHistory":
          return (
            <ClipboardText
              size={21}
              color={colors.textSecondary}
              variant="Bold"
            />
          );
        case "bodyWeight":
          return (
            <WeightMeter
              size={21}
              color={colors.textSecondary}
              variant="Bold"
            />
          );
      }
    };

    const showError = (error: unknown) => {
      const code = error instanceof BackupError ? error.code : "generic";
      Alert.alert(
        t("SettingsModal.backup.errors.title"),
        t(`SettingsModal.backup.errors.${code}`),
      );
    };

    const handleExport = async () => {
      setBusy(true);
      try {
        await exportBackup(exportSelection);
        Alert.alert(
          t("SettingsModal.backup.export.successTitle"),
          t("SettingsModal.backup.export.successMessage"),
        );
      } catch (error) {
        showError(error);
      } finally {
        setBusy(false);
      }
    };

    const handleChooseImportFile = async () => {
      setBusy(true);
      try {
        const selectedBackup = await pickBackup();
        if (!selectedBackup) return;

        setPreview(selectedBackup);
        setImportSelection({ ...selectedBackup.available });
        setImportMode("merge");
        setView("import");
      } catch (error) {
        showError(error);
      } finally {
        setBusy(false);
      }
    };

    const executeImport = async () => {
      if (!preview) return;

      setBusy(true);
      try {
        await importBackup(preview, importSelection, importMode);
        onImported?.();
        Alert.alert(
          t("SettingsModal.backup.import.successTitle"),
          t("SettingsModal.backup.import.successMessage"),
          [
            {
              text: t("SettingsModal.backup.actions.done"),
              onPress: () => bottomSheetModalRef.current?.dismiss(),
            },
          ],
        );
      } catch (error) {
        showError(error);
      } finally {
        setBusy(false);
      }
    };

    const confirmImport = () => {
      if (!BACKUP_CATEGORIES.some((category) => importSelection[category])) {
        showError(new BackupError("no-selection"));
        return;
      }

      Alert.alert(
        t(`SettingsModal.backup.import.confirm.${importMode}.title`),
        t(`SettingsModal.backup.import.confirm.${importMode}.message`),
        [
          {
            text: t("SettingsModal.backup.actions.cancel"),
            style: "cancel",
          },
          {
            text: t(`SettingsModal.backup.modes.${importMode}`),
            style: importMode === "replace" ? "destructive" : "default",
            onPress: () => void executeImport(),
          },
        ],
      );
    };

    const renderHeader = (
      title: string,
      subtitle: string,
      onBack?: () => void,
    ) => (
      <View style={styles.header}>
        {onBack ? (
          <TouchableOpacity
            style={styles.backButton}
            onPress={onBack}
            disabled={busy}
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
          <Text
            style={styles.headerTitle}
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {title}
          </Text>
          <Text style={styles.headerSubtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        </View>

        <View style={styles.headerSpacer} />
      </View>
    );

    const renderCategories = (
      selection: CategorySelection,
      setter: React.Dispatch<React.SetStateAction<CategorySelection>>,
      available?: CategorySelection,
    ) => (
      <View style={styles.categoryList}>
        {BACKUP_CATEGORIES.map((category) => {
          const isAvailable = available?.[category] ?? true;
          if (!isAvailable) return null;
          const selected = selection[category];

          return (
            <TouchableOpacity
              key={category}
              style={[styles.categoryRow, selected && styles.categorySelected]}
              activeOpacity={0.75}
              onPress={() => toggleCategory(category, setter)}
              disabled={busy}
            >
              <View style={styles.categoryIcon}>{categoryIcon(category)}</View>
              <View style={styles.categoryText}>
                <Text style={styles.categoryTitle}>
                  {categoryTitle(category)}
                </Text>
                <Text style={styles.categoryDescription}>
                  {categoryDescription(category)}
                </Text>
                {preview && available && (
                  <Text style={styles.categoryCount}>
                    {t("SettingsModal.backup.import.itemCount", {
                      count: preview.counts[category],
                    })}
                  </Text>
                )}
              </View>
              <View
                style={[styles.checkbox, selected && styles.checkboxSelected]}
              >
                {selected && (
                  <Ionicons
                    name="checkmark"
                    size={14}
                    color={colors.primaryContrast}
                  />
                )}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    );

    const renderHome = () => (
      <>
        {renderHeader(
          t("SettingsModal.backup.title"),
          t("SettingsModal.backup.subtitle"),
          () => bottomSheetModalRef.current?.dismiss(),
        )}

        <TouchableOpacity
          style={styles.actionCard}
          activeOpacity={0.75}
          onPress={() => setView("export")}
          disabled={busy}
        >
          <View style={styles.actionIcon}>
            <ExportCurve size={22} color={colors.textPrimary} variant="Bold" />
          </View>
          <View style={styles.actionText}>
            <Text style={styles.actionTitle}>
              {t("SettingsModal.backup.export.title")}
            </Text>
            <Text style={styles.actionDescription}>
              {t("SettingsModal.backup.export.description")}
            </Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={colors.textTertiary}
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionCard}
          activeOpacity={0.75}
          onPress={() => void handleChooseImportFile()}
          disabled={busy}
        >
          <View style={styles.actionIcon}>
            {busy ? (
              <ActivityIndicator size="small" color={colors.textPrimary} />
            ) : (
              <ImportCurve
                size={22}
                color={colors.textPrimary}
                variant="Bold"
              />
            )}
          </View>
          <View style={styles.actionText}>
            <Text style={styles.actionTitle}>
              {t("SettingsModal.backup.import.title")}
            </Text>
            <Text style={styles.actionDescription}>
              {t("SettingsModal.backup.import.description")}
            </Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={colors.textTertiary}
          />
        </TouchableOpacity>

        <Text style={styles.privacyNote}>
          <Ionicons
            name="lock-closed-outline"
            size={13}
            color={colors.textTertiary}
          />{" "}
          {t("SettingsModal.backup.localOnly")}
        </Text>
      </>
    );

    const renderExport = () => {
      const hasSelection = BACKUP_CATEGORIES.some(
        (category) => exportSelection[category],
      );

      return (
        <>
          {renderHeader(
            t("SettingsModal.backup.export.title"),
            t("SettingsModal.backup.export.selectDescription"),
            () => setView("home"),
          )}
          {renderCategories(exportSelection, setExportSelection)}
          <TouchableOpacity
            style={[
              styles.primaryButton,
              (!hasSelection || busy) && styles.buttonDisabled,
            ]}
            onPress={() => void handleExport()}
            disabled={!hasSelection || busy}
          >
            {busy ? (
              <ActivityIndicator size="small" color={colors.primaryContrast} />
            ) : (
              <ExportCurve
                size={18}
                color={colors.primaryContrast}
                variant="Bold"
              />
            )}
            <Text style={styles.primaryButtonText}>
              {t("SettingsModal.backup.actions.export")}
            </Text>
          </TouchableOpacity>
        </>
      );
    };

    const renderImport = () => {
      if (!preview) return null;
      const hasSelection = BACKUP_CATEGORIES.some(
        (category) => importSelection[category],
      );

      return (
        <>
          {renderHeader(
            t("SettingsModal.backup.import.title"),
            t("SettingsModal.backup.import.reviewDescription"),
            () => setView("home"),
          )}
          <View style={styles.fileCard}>
            <Ionicons
              name="document-text-outline"
              size={20}
              color={colors.textSecondary}
            />
            <View style={styles.fileText}>
              <Text style={styles.fileName} numberOfLines={1}>
                {preview.fileName}
              </Text>
              <Text style={styles.fileMeta}>
                {t("SettingsModal.backup.import.validFile")}
              </Text>
            </View>
          </View>

          <Text style={styles.smallHeading}>
            {t("SettingsModal.backup.import.selectTitle")}
          </Text>
          {renderCategories(
            importSelection,
            setImportSelection,
            preview.available,
          )}

          <Text style={styles.smallHeading}>
            {t("SettingsModal.backup.import.modeTitle")}
          </Text>
          <View style={styles.modeContainer}>
            {(["merge", "replace"] as const).map((mode) => (
              <TouchableOpacity
                key={mode}
                style={[
                  styles.modeButton,
                  importMode === mode && styles.modeButtonSelected,
                ]}
                onPress={() => setImportMode(mode)}
                disabled={busy}
              >
                <Text
                  style={[
                    styles.modeText,
                    importMode === mode && styles.modeTextSelected,
                  ]}
                >
                  {t(`SettingsModal.backup.modes.${mode}`)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text
            style={[
              styles.modeDescription,
              importMode === "replace" && styles.replaceWarning,
            ]}
          >
            {t(`SettingsModal.backup.import.modeDescription.${importMode}`)}
          </Text>

          <TouchableOpacity
            style={[
              styles.primaryButton,
              (!hasSelection || busy) && styles.buttonDisabled,
            ]}
            onPress={confirmImport}
            disabled={!hasSelection || busy}
          >
            {busy ? (
              <ActivityIndicator size="small" color={colors.primaryContrast} />
            ) : (
              <ImportCurve
                size={18}
                color={colors.primaryContrast}
                variant="Bold"
              />
            )}
            <Text style={styles.primaryButtonText}>
              {t("SettingsModal.backup.actions.import")}
            </Text>
          </TouchableOpacity>
        </>
      );
    };

    return (
      <BottomSheetModal
        ref={bottomSheetModalRef}
        index={0}
        topInset={insets.top}
        handleComponent={null}
        enablePanDownToClose={!busy}
        onChange={handleSheetChange}
        backdropComponent={(props) => (
          <BottomSheetBackdrop
            {...props}
            disappearsOnIndex={-1}
            appearsOnIndex={0}
            opacity={0.65}
          />
        )}
        backgroundStyle={styles.sheetBackground}
      >
        <BottomSheetScrollView
          contentContainerStyle={[
            styles.content,
            { paddingBottom: 24 + insets.bottom },
          ]}
        >
          {view === "home" && renderHome()}
          {view === "export" && renderExport()}
          {view === "import" && renderImport()}
        </BottomSheetScrollView>
      </BottomSheetModal>
    );
  },
);

DataBackupSheet.displayName = "DataBackupSheet";

const makeStyles = (c: ThemeColors) =>
  StyleSheet.create({
    sheetBackground: {
      backgroundColor: c.background,
      borderTopWidth: 0.3,
      borderTopColor: c.border,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
    },
    handleIndicator: {
      backgroundColor: c.borderStrong,
      marginVertical: 5,
    },
    content: {
      paddingHorizontal: 18,
      paddingTop: responsiveSize(30, 35, 35),
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: responsiveSize(16, 22, 26),
    },
    headerSpacer: {
      width: responsiveSize(36, 40, 44),
    },
    backButton: {
      width: responsiveSize(36, 40, 44),
      height: responsiveSize(36, 40, 44),
      borderRadius: 24,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      justifyContent: "center",
      alignItems: "center",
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
      textAlign: "center",
      marginTop: responsiveSize(1, 2, 2),
      lineHeight: responsiveSize(14, 16, 18),
    },
    actionCard: {
      minHeight: 76,
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surface,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: c.border,
      padding: 14,
      marginBottom: 10,
    },
    actionIcon: {
      width: 42,
      height: 42,
      borderRadius: 12,
      backgroundColor: c.surfaceMuted,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 12,
    },
    actionText: {
      flex: 1,
      paddingRight: 8,
    },
    actionTitle: {
      color: c.textPrimary,
      fontSize: 16,
      fontFamily: "Manrope-SemiBold",
      marginBottom: 3,
    },
    actionDescription: {
      color: c.textSecondary,
      fontSize: 12,
      fontFamily: "Manrope-Regular",
      lineHeight: 17,
    },
    privacyNote: {
      color: c.textTertiary,
      fontSize: 12,
      fontFamily: "Manrope-Regular",
      textAlign: "center",
      lineHeight: 17,
      marginTop: 10,
    },
    categoryList: {
      gap: 8,
    },
    categoryRow: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.inputBackground,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: c.border,
      padding: 12,
    },
    categorySelected: {
      backgroundColor: c.surfaceElevated,
      borderColor: c.borderStrong,
    },
    categoryIcon: {
      width: 38,
      height: 38,
      borderRadius: 11,
      backgroundColor: c.surfaceMuted,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 11,
    },
    strengthImage: {
      width: 25,
      height: 25,
      tintColor: c.textSecondary,
    },
    cardioImage: {
      width: 21,
      height: 21,
      tintColor: c.textSecondary,
    },
    categoryText: {
      flex: 1,
      paddingRight: 10,
    },
    categoryTitle: {
      color: c.textPrimary,
      fontSize: 14,
      fontFamily: "Manrope-SemiBold",
      marginBottom: 2,
    },
    categoryDescription: {
      color: c.textSecondary,
      fontSize: 11,
      fontFamily: "Manrope-Regular",
      lineHeight: 15,
    },
    categoryCount: {
      color: c.textSecondary,
      fontSize: 11,
      fontFamily: "Manrope-Medium",
      marginTop: 3,
    },
    checkbox: {
      width: 22,
      height: 22,
      borderRadius: 7,
      borderWidth: 1.5,
      borderColor: c.borderStrong,
      alignItems: "center",
      justifyContent: "center",
    },
    checkboxSelected: {
      backgroundColor: c.primary,
      borderColor: c.primary,
    },
    primaryButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: c.primary,
      borderRadius: 30,
      paddingVertical: 15,
      marginTop: 18,
    },
    primaryButtonText: {
      color: c.primaryContrast,
      fontSize: 16,
      fontFamily: "Manrope-SemiBold",
    },
    buttonDisabled: {
      opacity: 0.4,
    },
    fileCard: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: c.surface,
      borderRadius: 13,
      padding: 12,
      marginBottom: 18,
    },
    fileText: {
      flex: 1,
      marginLeft: 10,
    },
    fileName: {
      color: c.textPrimary,
      fontSize: 13,
      fontFamily: "Manrope-Medium",
    },
    fileMeta: {
      color: c.textTertiary,
      fontSize: 11,
      fontFamily: "Manrope-Regular",
      marginTop: 2,
    },
    smallHeading: {
      color: c.textSecondary,
      fontSize: 13,
      fontFamily: "Manrope-SemiBold",
      marginBottom: 9,
      marginTop: 5,
    },
    modeContainer: {
      flexDirection: "row",
      backgroundColor: c.surface,
      borderRadius: 12,
      padding: 4,
    },
    modeButton: {
      flex: 1,
      minHeight: 38,
      borderRadius: 9,
      alignItems: "center",
      justifyContent: "center",
    },
    modeButtonSelected: {
      backgroundColor: c.primary,
    },
    modeText: {
      color: c.textSecondary,
      fontSize: 13,
      fontFamily: "Manrope-SemiBold",
    },
    modeTextSelected: {
      color: c.primaryContrast,
    },
    modeDescription: {
      color: c.textSecondary,
      fontSize: 12,
      fontFamily: "Manrope-Regular",
      lineHeight: 17,
      marginTop: 9,
    },
    replaceWarning: {
      color: c.danger,
    },
  });

export default DataBackupSheet;
