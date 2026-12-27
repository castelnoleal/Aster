import * as React from 'react';
import {
  TextInput,
  type TextInputInstance,
  TextInputProps,
  View,
  Animated,
  TouchableOpacity,
  Alert,
  ScrollView,
  Image,
} from 'react-native';
import {launchCamera, launchImageLibrary} from 'react-native-image-picker';
import {useCameraPermission} from 'react-native-vision-camera';
import ReactNativeHapticFeedback from 'react-native-haptic-feedback';

import {observer} from 'mobx-react';
import {IconButton, Text} from 'react-native-paper';

import {palTint} from '../../utils/familiars';
import {hasVideoCapability} from '../../utils/pal-capabilities';

import {VideoRecorderIcon} from '../../assets/icons';

import {AsterIcon, type AsterIconName} from '../AsterIcon';
import {FileChip} from '../FileChip';
import {ToolButton} from '../ToolButton';
import {useTheme, useVoiceCapture} from '../../hooks';

import {createStyles} from './styles';

import {
  asrStore,
  chatSessionStore,
  modelStore,
  palStore,
  voiceModeStore,
} from '../../store';

import type {ComposerFile} from '../../utils/chatFiles';
import {MessageType} from '../../utils/types';
import {L10nContext, UserContext} from '../../utils';
import {t} from '../../locales';

import {
  SendButton,
  StopButton,
  Menu,
  VoiceChip,
  MicButton,
  VoiceRecordingBar,
  VoiceModeButton,
} from '..';

export interface ChatInputTopLevelProps {
  /** Whether the AI is currently streaming tokens */
  isStreaming?: boolean;
  /** Will be called on {@link SendButton} tap. Has {@link MessageType.PartialText} which can
   * be transformed to {@link MessageType.Text} and added to the messages list. */
  onSendPress: (message: MessageType.PartialText) => void;
  onStopPress?: () => void;
  onCancelEdit?: () => void;
  onPalBtnPress?: () => void;
  /** Opens the model side of the picker. */
  onModelBtnPress?: () => void;
  /** Files being read or ready to send with the next message. */
  files?: ComposerFile[];
  onPickFiles?: () => void;
  onRemoveFile?: (id: string) => void;
  /** Said under the files, such as how much of a long one is read. */
  filesNote?: string;
  isStopVisible?: boolean;
  /** Controls the visibility behavior of the {@link SendButton} based on the
   * `TextInput` state. Defaults to `editing`. */
  sendButtonVisibilityMode?: 'always' | 'editing';
  textInputProps?: TextInputProps;
  isPickerVisible?: boolean;
  inputBackgroundColor?: string;
  /** External control for selected images (for edit mode) */
  defaultImages?: string[];
  onDefaultImagesChange?: (images: string[]) => void;

  /** Camera-specific props */
  isCameraActive?: boolean;
  onStartCamera?: () => void;
  /** For camera input, allows direct editing of the prompt text */
  promptText?: string;
  onPromptTextChange?: (text: string) => void;
  /** Whether to show the image upload button */
  showImageUpload?: boolean;
  isVisionEnabled?: boolean;
  /** Whether to show the thinking toggle button */
  showThinkingToggle?: boolean;
  /** Whether thinking mode is currently enabled */
  isThinkingEnabled?: boolean;
  /** Callback when thinking toggle is pressed */
  onThinkingToggle?: (enabled: boolean) => void;
  /** Append a voice transcript to the composer (never auto-sent). */
  appendTranscript?: (text: string) => void;
  /**
   * Opens voice mode; the empty composer then shows the voice button.
   * `focusInput` puts the cursor back in this composer.
   */
  onVoicePress?: (focusInput: () => void) => void;
  /** Whether the model supports graded reasoning effort (axis 2) */
  supportsEffort?: boolean;
  /** The graded effort value set, e.g. ['low','medium','high'] */
  effortValues?: string[];
  /** Currently selected reasoning effort (when graded) */
  reasoningEffort?: string;
  /** Callback to cycle the graded effort state (off -> values -> off) */
  onEffortCycle?: () => void;
}

export interface ChatInputAdditionalProps {
  /** Camera-specific props */
  isCameraActive?: boolean;
  onStartCamera?: () => void;
  /** For camera input, allows direct editing of the prompt text */
  promptText?: string;
  onPromptTextChange?: (text: string) => void;
  /** Whether to show the image upload button */
  showImageUpload?: boolean;
  /** Whether to show the thinking toggle button */
  showThinkingToggle?: boolean;
  /** Whether thinking mode is currently enabled */
  isThinkingEnabled?: boolean;
  /** Callback when thinking toggle is pressed */
  onThinkingToggle?: (enabled: boolean) => void;
  /** Whether the model supports graded reasoning effort (axis 2) */
  supportsEffort?: boolean;
  /** The graded effort value set, e.g. ['low','medium','high'] */
  effortValues?: string[];
  /** Currently selected reasoning effort (when graded) */
  reasoningEffort?: string;
  /** Callback to cycle the graded effort state (off -> values -> off) */
  onEffortCycle?: () => void;
}

export type ChatInputProps = ChatInputTopLevelProps & ChatInputAdditionalProps;

const hapticOptions = {
  enableVibrateFallback: true,
  ignoreAndroidSystemSettings: false,
};

/** Bottom bar input component with a text input, attachment and
 * send buttons inside. By default hides send button when text input is empty. */
export const ChatInput = observer(
  ({
    isStreaming = false,
    onSendPress,
    onStopPress,
    onCancelEdit,
    onPalBtnPress,
    onModelBtnPress,
    files = [],
    onPickFiles,
    onRemoveFile,
    filesNote,
    isStopVisible,
    sendButtonVisibilityMode,
    textInputProps,
    inputBackgroundColor,
    isCameraActive = false,
    onStartCamera,
    promptText,
    onPromptTextChange,
    showImageUpload = false,
    isVisionEnabled = false,
    defaultImages,
    onDefaultImagesChange,
    showThinkingToggle = false,
    isThinkingEnabled = false,
    onThinkingToggle,
    appendTranscript,
    onVoicePress,
    supportsEffort = false,
    effortValues = [],
    reasoningEffort,
    onEffortCycle,
  }: ChatInputProps) => {
    const l10n = React.useContext(L10nContext);
    const theme = useTheme();
    const user = React.useContext(UserContext);
    const inputRef = React.useRef<TextInputInstance>(null);
    const focusInput = React.useCallback(() => inputRef.current?.focus(), []);
    // iOS keeps the old height when only `value` is cleared: react/react-native#56291
    const clearNativeText = () => inputRef.current?.clear();
    const editBarHeight = React.useRef(new Animated.Value(0)).current;
    const activePalId = chatSessionStore.activePalId;
    const currentActivePal = palStore.pals.find(pal => pal.id === activePalId);

    const voiceCapture = useVoiceCapture({
      onTranscript: appendTranscript ?? (() => {}),
    });
    const isVoiceCaptureActive =
      asrStore.captureState === 'recording' ||
      asrStore.captureState === 'transcribing';

    // Camera permission hook from react-native-vision-camera
    const {hasPermission, requestPermission} = useCameraPermission();

    const hasActiveModel = !!modelStore.activeModelId;

    // Use `defaultValue` if provided
    const [text, setText] = React.useState(textInputProps?.defaultValue ?? '');
    // State for selected images - use external control when provided
    const [internalSelectedImages, setInternalSelectedImages] = React.useState<
      string[]
    >([]);
    const selectedImages = defaultImages ?? internalSelectedImages;
    const setSelectedImages =
      onDefaultImagesChange ?? setInternalSelectedImages;
    // State for image upload menu
    const [showImageUploadMenu, setShowImageUploadMenu] = React.useState(false);
    // State for showing "model not loaded" helper text
    const [showModelWarning, setShowModelWarning] = React.useState(false);
    const isEditMode = chatSessionStore.isEditMode;
    const wasEditing = React.useRef(isEditMode);
    const isStopping = chatSessionStore.isStopping;

    const styles = createStyles({theme, isEditMode});

    // For camera input, use promptText if provided
    const isVideoCapable =
      currentActivePal && hasVideoCapability(currentActivePal);
    const value =
      isVideoCapable && promptText !== undefined
        ? promptText
        : (textInputProps?.value ?? text);

    React.useEffect(() => {
      if (isEditMode) {
        // Animate edit bar height
        Animated.spring(editBarHeight, {
          toValue: 28,
          useNativeDriver: false,
          friction: 8,
        }).start();
        // Focus input
        inputRef.current?.focus();
      } else {
        Animated.spring(editBarHeight, {
          toValue: 0,
          useNativeDriver: false,
          friction: 8,
        }).start();
        // Leaving an edit empties the composer. Merely being drawn again, as
        // when the first message moves it to the bottom, must not.
        if (wasEditing.current) {
          onCancelEdit?.();
        }
      }
      wasEditing.current = isEditMode;
    }, [isEditMode, editBarHeight, onCancelEdit]);

    const handleChangeText = (newText: string) => {
      if (isVideoCapable && onPromptTextChange) {
        onPromptTextChange(newText);
      } else {
        setText(newText);
        textInputProps?.onChangeText?.(newText);
      }
    };

    const readyFiles = files.filter(file => file.state === 'ready');
    const isReading = files.some(file => file.state === 'reading');

    const handleSend = () => {
      const typed = value.trim();
      if (isReading || (!typed && readyFiles.length === 0)) {
        if (!typed) {
          focusInput();
        }
        return;
      }
      if (!hasActiveModel) {
        ReactNativeHapticFeedback.trigger('notificationWarning', hapticOptions);
        setShowModelWarning(true);
        setTimeout(() => setShowModelWarning(false), 3000);
        onModelBtnPress?.();
        return;
      }
      clearNativeText();
      onSendPress({
        text: typed || l10n.files.defaultQuestion,
        type: 'text',
        imageUris: selectedImages.length > 0 ? selectedImages : undefined,
        ...(readyFiles.length > 0 && {
          metadata: {files: readyFiles.map(file => file.content)},
        }),
      });
      setText('');
      setSelectedImages([]);
    };

    // Handle plus button press to show image upload menu
    const handlePlusButtonPress = () => {
      setShowImageUploadMenu(true);
    };

    // Need to figure this out:
    // Handle taking a photo with the camera using react-native-image-picker
    // but with permission checking from react-native-vision-camera
    const handleTakePhoto = async () => {
      try {
        if (!hasPermission) {
          const permissionResult = await requestPermission();
          if (!permissionResult) {
            Alert.alert(
              l10n.camera.permissionTitle,
              l10n.camera.permissionMessage,
            );
            setShowImageUploadMenu(false);
            return;
          }
        }

        // Disable auto-release during camera operation
        // this is only needed on Android.
        modelStore.disableAutoRelease('camera-photo');

        const result = await launchCamera({
          mediaType: 'photo',
          quality: 0.8,
        });

        if (result.errorCode === 'camera_unavailable') {
          Alert.alert(l10n.camera.errorTitle, l10n.camera.noDevice);
        } else if (result.errorCode) {
          Alert.alert(
            l10n.errors.cameraErrorTitle,
            l10n.errors.cameraErrorMessage,
          );
        } else if (
          result.assets &&
          result.assets.length > 0 &&
          result.assets[0].uri
        ) {
          const newImages = [...selectedImages, result.assets[0].uri];
          setSelectedImages(newImages);
        }
        setShowImageUploadMenu(false);
      } catch (error) {
        console.error('Error taking photo:', error);
        Alert.alert(
          l10n.errors.cameraErrorTitle,
          l10n.errors.cameraErrorMessage,
        );
      } finally {
        // Re-enable auto-release after camera operation
        modelStore.enableAutoRelease('camera-photo');
      }
    };

    // Handle selecting images from the gallery
    const handleSelectImages = async () => {
      try {
        // Disable auto-release during gallery operation
        // this is only needed on Android.
        modelStore.disableAutoRelease('image-gallery');

        const result = await launchImageLibrary({
          mediaType: 'photo',
          selectionLimit: 5, // Allow multiple images
          quality: 0.8,
        });

        if (result.assets && result.assets.length > 0) {
          const newUris = result.assets
            .filter(asset => asset.uri)
            .map(asset => asset.uri as string);

          if (newUris.length > 0) {
            const newImages = [...selectedImages, ...newUris];
            setSelectedImages(newImages);
          }
        }
        setShowImageUploadMenu(false);
      } catch (error) {
        console.error('Error selecting images:', error);
        Alert.alert(
          l10n.errors.galleryErrorTitle,
          l10n.errors.galleryErrorMessage,
        );
      } finally {
        // Re-enable auto-release after gallery operation
        modelStore.enableAutoRelease('image-gallery');
      }
    };

    // Remove an image from the selection
    const handleRemoveImage = (index: number) => {
      const newImages = [...selectedImages];
      newImages.splice(index, 1);
      setSelectedImages(newImages);
    };

    const handleCancel = () => {
      clearNativeText();
      setText('');
      onCancelEdit?.();
    };

    const isSendButtonVisible =
      !isStreaming &&
      !isStopVisible &&
      user &&
      !isVideoCapable && // Hide send button for video-capable pals
      (sendButtonVisibilityMode === 'always' || value.trim());
    const isVoiceModeButtonVisible =
      !!onVoicePress &&
      voiceModeStore.supported &&
      !value.trim() &&
      selectedImages.length === 0 &&
      !isEditMode &&
      !isVideoCapable &&
      !isStopVisible &&
      !isVoiceCaptureActive;

    const tint = palTint(currentActivePal);
    const onSurfaceColor = tint?.[0] || theme.colors.text;
    const onSurfaceColorVariant = onSurfaceColor + '55'; // for disabled state or placeholder text

    const attachIcon = (name: AsterIconName) => (
      <AsterIcon name={name} size={20} color={theme.colors.onSurface} />
    );

    // Localize the current graded-effort tier through the same table the
    // model-settings chips use; fall back to the raw token for an unlisted one.
    const effortLevelLabels = l10n.components.modelSettingsSheet.effortLevels;
    const localizedEffort =
      reasoningEffort && reasoningEffort in effortLevelLabels
        ? effortLevelLabels[reasoningEffort as keyof typeof effortLevelLabels]
        : reasoningEffort;

    return (
      <View style={styles.container}>
        <View style={styles.inputContainer}>
          {/* Edit Bar (when in edit mode) */}
          {isEditMode && (
            <Animated.View
              style={[
                styles.editBar,
                {
                  height: editBarHeight,
                },
              ]}>
              <Text variant="labelSmall" style={styles.editBarText}>
                Editing message
              </Text>
              <IconButton
                icon="close"
                size={16}
                onPress={handleCancel}
                style={styles.editBarButton}
                iconColor={theme.colors.onSurfaceVariant}
              />
            </Animated.View>
          )}

          {/* Image Preview Section */}
          {selectedImages.length > 0 && (
            <View
              style={[
                styles.imagePreviewContainer,
                isEditMode && styles.imagePreviewContainerEditMode,
              ]}>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.imageScrollContent}>
                {selectedImages.map((uri, index) => (
                  <View key={`${uri}-${index}`} style={styles.imageContainer}>
                    <Image
                      source={{uri}}
                      style={styles.previewImage}
                      accessibilityLabel={`Image preview ${index + 1} of ${
                        selectedImages.length
                      }`}
                    />
                    <IconButton
                      icon="close-circle"
                      size={20}
                      iconColor={theme.colors.error}
                      style={styles.removeImageButton}
                      onPress={() => handleRemoveImage(index)}
                      accessibilityLabel={`Remove image ${index + 1}`}
                    />
                  </View>
                ))}
              </ScrollView>
            </View>
          )}

          {files.length > 0 && (
            <View style={[styles.files, isEditMode && styles.filesInEdit]}>
              {files.map(file => (
                <FileChip
                  key={file.id}
                  file={file}
                  onRemove={() => onRemoveFile?.(file.id)}
                />
              ))}
              {filesNote ? (
                <Text
                  testID="files-note"
                  style={[
                    styles.filesNote,
                    {color: theme.colors.onSurfaceVariant},
                  ]}>
                  {filesNote}
                </Text>
              ) : null}
            </View>
          )}

          {/* Text Input Area (Top Row) */}
          <View
            style={[
              styles.textInputArea,
              {
                paddingTop: isEditMode
                  ? selectedImages.length > 0 || files.length > 0
                    ? 8 // Reduced padding when images present in edit mode
                    : 46 // Edit bar height (28px) + normal padding (18px)
                  : selectedImages.length > 0
                    ? 0
                    : files.length > 0
                      ? 10
                      : 18,
              },
            ]}>
            {/* Subtle Prompt Label for Video Pals */}
            {isVideoCapable && (
              <Text
                variant="labelSmall"
                style={[styles.promptLabel, {color: onSurfaceColorVariant}]}>
                {l10n.palsScreen.prompt}:
              </Text>
            )}
            <TextInput
              ref={inputRef}
              multiline
              placeholder={
                isVideoCapable
                  ? l10n.video.promptPlaceholder
                  : l10n.components.chatInput.inputPlaceholder
              }
              placeholderTextColor={onSurfaceColorVariant}
              underlineColorAndroid="transparent"
              {...textInputProps}
              style={[
                styles.input,
                textInputProps?.style,
                {
                  color: onSurfaceColor,
                },
                isVideoCapable && styles.inputWithLabel,
              ]}
              onChangeText={handleChangeText}
              value={value}
              editable={
                isVideoCapable
                  ? !isStreaming && !isCameraActive
                  : textInputProps?.editable !== false
              }
              testID="chat-input"
              accessibilityLabel="Message input"
            />
          </View>

          {/* Control Bar (Bottom Row) */}
          {isVoiceCaptureActive ? (
            <VoiceRecordingBar
              onCancel={voiceCapture.cancel}
              onStop={voiceCapture.stop}
            />
          ) : (
            <View style={styles.controlBar}>
              <View style={styles.tools}>
                <ToolButton
                  testID="pal-selector"
                  labelTestID="active-pal-name"
                  icon="star"
                  label={currentActivePal?.name ?? l10n.familiars.choose}
                  accessibilityLabel={`${l10n.familiars.choose}: ${
                    currentActivePal?.name ?? ''
                  }`}
                  onPress={onPalBtnPress}
                />
                <ToolButton
                  testID="model-selector"
                  icon="connections"
                  label={
                    modelStore.isContextLoading
                      ? l10n.look.waking
                      : (modelStore.activeModel?.name ?? l10n.look.chooseModel)
                  }
                  accessibilityLabel={`${l10n.familiars.chooseModel}: ${
                    modelStore.activeModel?.name ?? ''
                  }`}
                  onPress={onModelBtnPress ?? onPalBtnPress}
                />
                {showImageUpload && !isVideoCapable && (
                  <Menu
                    visible={showImageUploadMenu}
                    onDismiss={() => setShowImageUploadMenu(false)}
                    anchorPosition="top"
                    anchor={
                      <ToolButton
                        testID="attach-button"
                        icon="attach"
                        label={l10n.look.attach}
                        disabled={isStreaming}
                        onPress={handlePlusButtonPress}
                      />
                    }>
                    {onPickFiles ? (
                      <Menu.Item
                        testID="attach-file"
                        label={l10n.files.choose}
                        leadingIcon={() => attachIcon('file')}
                        onPress={() => {
                          setShowImageUploadMenu(false);
                          onPickFiles();
                        }}
                      />
                    ) : null}
                    <Menu.Item
                      testID="attach-photo"
                      label={
                        isVisionEnabled
                          ? l10n.common.gallery
                          : l10n.files.photoNeedsVision
                      }
                      disabled={!isVisionEnabled}
                      leadingIcon={() => attachIcon('photo')}
                      onPress={handleSelectImages}
                    />
                    <Menu.Item
                      testID="attach-camera"
                      label={l10n.camera.takePhoto}
                      disabled={!isVisionEnabled}
                      leadingIcon={() => attachIcon('camera')}
                      onPress={handleTakePhoto}
                    />
                  </Menu>
                )}
                {appendTranscript && <MicButton onStart={voiceCapture.start} />}
                {isVoiceModeButtonVisible && (
                  <VoiceModeButton onPress={() => onVoicePress?.(focusInput)} />
                )}
                {/* Graded models cycle off, low, medium, high; others toggle. */}
                {showThinkingToggle && !isCameraActive && (
                  <ToolButton
                    testID="thinking-toggle"
                    labelTestID="thinking-toggle-label"
                    icon="think"
                    on={isThinkingEnabled}
                    label={
                      (supportsEffort && isThinkingEnabled
                        ? localizedEffort
                        : undefined) ??
                      l10n.components.chatInput.thinkingToggle.thinkText
                    }
                    onPress={() =>
                      supportsEffort && effortValues.length > 0
                        ? onEffortCycle?.()
                        : onThinkingToggle?.(!isThinkingEnabled)
                    }
                    accessibilityLabel={
                      supportsEffort && effortValues.length > 0
                        ? t(
                            l10n.components.chatInput.thinkingToggle
                              .cycleEffort,
                            {level: localizedEffort ?? ''},
                          )
                        : isThinkingEnabled
                          ? l10n.components.chatInput.thinkingToggle
                              .disableThinking
                          : l10n.components.chatInput.thinkingToggle
                              .enableThinking
                    }
                  />
                )}
                {/* Reading aloud stays reachable so it can always be stopped.
                  Renders nothing when speech is unavailable. */}
                <VoiceChip />
              </View>

              {/* Right Controls */}
              <View style={styles.rightControls}>
                {/* Helper text for model not loaded */}
                {showModelWarning && !hasActiveModel && (
                  <View style={styles.helperTextContainer}>
                    <Text variant="bodySmall" style={styles.helperText}>
                      {l10n.chat.cannotSendWithoutModel}
                    </Text>
                  </View>
                )}

                {/* Send/Stop Button */}
                {isStopVisible ? (
                  <StopButton color={tint?.[0]} onPress={onStopPress} />
                ) : isVideoCapable && !isCameraActive ? (
                  /* Compact Start Video Button for Video Pals */
                  <TouchableOpacity
                    style={[
                      styles.compactVideoButton,
                      {
                        backgroundColor: onSurfaceColor,
                      },
                    ]}
                    onPress={onStartCamera}
                    accessibilityLabel="Start video analysis"
                    accessibilityRole="button">
                    <VideoRecorderIcon
                      width={16}
                      height={16}
                      stroke="white"
                      strokeWidth={2}
                    />
                    <Text style={styles.compactButtonText}>
                      {l10n.video.startCamera}
                    </Text>
                  </TouchableOpacity>
                ) : (
                  isSendButtonVisible && (
                    <View pointerEvents="box-none">
                      <SendButton
                        color={tint?.[0] ?? theme.colors.accent.key}
                        iconColor={
                          tint
                            ? inputBackgroundColor
                            : theme.colors.accent.onKey
                        }
                        onPress={handleSend}
                        touchableOpacityProps={{
                          disabled: isStopping,
                          accessibilityState: {disabled: isStopping},
                        }}
                      />
                    </View>
                  )
                )}
              </View>
            </View>
          )}
        </View>
      </View>
    );
  },
);
