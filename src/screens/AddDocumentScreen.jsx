import { useState, useEffect, useLayoutEffect } from "react";
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  Alert,
  Linking,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import * as ImagePicker from "expo-image-picker";
import { Image } from "expo-image";
import Ionicons from "@expo/vector-icons/Ionicons";

import { useThemeContext } from "../contexts/theme/ThemeContext";
import { errorHaptic, successHaptic } from "../utils/haptics";
import { useAuthContext } from "../contexts/auth/AuthContext";
import { documentApi } from "../api";
import { documentTypeLabels } from "../utils/formatUtils";
import {
  validateTitle,
  validateImage,
  hasErrors,
} from "../utils/validation";

import FormField from "../components/FormField";
import AppButton from "../components/AppButton";
import TypeSelector from "../components/TypeSelector";
import LoadingView from "../components/LoadingView";

export default function AddDocumentScreen({ navigation, route }) {
  const { colors } = useThemeContext();
  const styles = createStyles(colors);

  const documentId = route.params?.documentId;
  const isEditMode = !!documentId;

  const [imageUri, setImageUri] = useState(null);
  const [type, setType] = useState("invoice");
  const [title, setTitle] = useState("");
  const [errors, setErrors] = useState({});
  const [isSaving, setIsSaving] = useState(false);
  const [isLoading, setIsLoading] = useState(isEditMode);
  const [originalDocument, setOriginalDocument] = useState(null);

  const { bottom } = useSafeAreaInsets();
  const { user } = useAuthContext();

  useEffect(() => {
    if (!isEditMode) {
      return;
    }

    documentApi
      .getById(documentId)
      .then((document) => {
        setOriginalDocument(document);
        setTitle(document.title);
        setType(document.type);
        setImageUri(document.imageUrl);
      })
      .catch(() => {
        Alert.alert("Грешка", "Документът не може да бъде зареден.");
        navigation.goBack();
      })
      .finally(() => setIsLoading(false));
  }, [documentId]);

  const setImageFromResult = (result) => {
    if (result.canceled) {
      return;
    }

    setImageUri(result.assets[0].uri);
    setErrors((prev) => ({ ...prev, image: "" }));
  };

  const takePhotoHandler = async () => {
    const permission = await ImagePicker.requestCameraPermissionsAsync();

    if (!permission.granted) {
      Alert.alert(
        "Няма достъп до камерата",
        "Разрешете достъп до камерата от настройките на телефона, за да снимате документи.",
        [
          { text: "Отказ", style: "cancel" },
          { text: "Отвори настройки", onPress: () => Linking.openSettings() },
        ],
      );
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });

    setImageFromResult(result);
  };

  const pickImageHandler = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      quality: 0.7,
    });

    setImageFromResult(result);
  };

  const titleChangeHandler = (text) => {
    setTitle(text);
    setErrors((prev) => ({ ...prev, title: "" }));
  };

  const saveHandler = async () => {
    if (isSaving) {
      return;
    }

    const newErrors = {
      image: validateImage(imageUri),
      title: validateTitle(title),
    };

    setErrors(newErrors);

    if (hasErrors(newErrors)) {
      errorHaptic();
      return;
    }

    setIsSaving(true);

    const documentData = {
      title: title.trim(),
      type,
      imageUri,
      userId: user.id,
    };

    try {
      if (isEditMode) {
        await documentApi.update(originalDocument, documentData);
      } else {
        await documentApi.create(documentData);
      }

      successHaptic();
      navigation.goBack();
    } catch (err) {
      Alert.alert("Грешка", "Документът не беше запазен. Опитайте отново.");
      setIsSaving(false);
    }
  };

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable
          style={({ pressed }) => [
            styles.saveButton,
            pressed && styles.saveButtonPressed,
          ]}
          onPress={saveHandler}
          hitSlop={10}
        >
          <Text style={styles.saveText}>
            {isSaving ? "Запазване..." : "Запази"}
          </Text>
        </Pressable>
      ),
    });
  }, [navigation, colors, imageUri, type, title, isSaving, originalDocument]);

  if (isLoading) {
    return <LoadingView />;
  }

  return (
    <KeyboardAwareScrollView
      contentContainerStyle={[styles.content, { paddingBottom: bottom + 16 }]}
      keyboardShouldPersistTaps="handled"
      bottomOffset={24}
    >
      <View style={styles.field}>
        <View
          style={[styles.preview, !!errors.image && styles.previewError]}
        >
          {imageUri ? (
            <Image source={{ uri: imageUri }} style={styles.image} />
          ) : (
            <View style={styles.placeholder}>
              <Ionicons
                name="document-text-outline"
                size={48}
                color={colors.textMuted}
              />
              <Text style={styles.placeholderText}>Няма снимка</Text>
            </View>
          )}
        </View>
        {!!errors.image && <Text style={styles.error}>{errors.image}</Text>}
      </View>

      <View style={styles.buttons}>
        <AppButton
          title="Камера"
          onPress={takePhotoHandler}
          style={styles.button}
        />
        <AppButton
          title="Галерия"
          variant="outline"
          onPress={pickImageHandler}
          style={styles.button}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Вид документ</Text>
        <TypeSelector
          value={type}
          onChange={setType}
          labels={documentTypeLabels}
        />
      </View>

      <FormField
        label="Описание"
        value={title}
        onChangeText={titleChangeHandler}
        placeholder="Фактура за наем – ноември"
        error={errors.title}
        returnKeyType="done"
      />
    </KeyboardAwareScrollView>
  );
}

function createStyles(colors) {
  return StyleSheet.create({
    content: {
      padding: 20,
      gap: 18,
    },
    field: {
      gap: 6,
    },
    label: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "600",
    },
    preview: {
      height: 280,
      borderRadius: 18,
      backgroundColor: colors.card,
      borderWidth: 1.5,
      borderColor: colors.border,
      borderStyle: "dashed",
      overflow: "hidden",
    },
    previewError: {
      borderColor: colors.error,
    },
    image: {
      width: "100%",
      height: "100%",
    },
    placeholder: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    placeholderText: {
      color: colors.textMuted,
      fontSize: 15,
    },
    error: {
      color: colors.error,
      fontSize: 13,
      fontWeight: "500",
    },
    buttons: {
      flexDirection: "row",
      gap: 12,
    },
    button: {
      flex: 1,
    },
    saveButton: {
      marginRight: 16,
      backgroundColor: colors.primaryButton,
      paddingVertical: 8,
      paddingHorizontal: 16,
      borderRadius: 10,
    },
    saveButtonPressed: {
      opacity: 0.8,
    },
    saveText: {
      color: colors.white,
      fontSize: 15,
      fontWeight: "bold",
    },
  });
}
