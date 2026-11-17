// ---------------------------------------------------------------------------
// R4 — Scan / Upload Screen
// "expo-camera capture with an alignment guide, expo-image-picker for
//  gallery photos, expo-document-picker for PDFs. This module only captures
//  and sends the image/file — it does NOT do OCR itself."
// — Module Priority Guide §R4
// ---------------------------------------------------------------------------
import { useState, useEffect, useRef, useCallback } from 'react';
import {
  Alert,
  Animated,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

import { Colors, FontSize, Spacing, BorderRadius } from '@/constants/theme';
import { api } from '@/services/api';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
type ScanTab = 'camera' | 'photo' | 'document';

interface CapturedImage {
  type: 'image';
  uri: string;
}
interface CapturedDocument {
  type: 'document';
  uri: string;
  name: string;
  size?: number;
}
type CapturedFile = CapturedImage | CapturedDocument;

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export default function ScanScreen() {
  const router = useRouter();
  const { mode } = useLocalSearchParams<{ mode?: string }>();

  // Camera
  const [permission, requestPermission] = useCameraPermissions();
  const cameraRef = useRef<CameraView>(null);

  // UI state
  const [activeTab, setActiveTab] = useState<ScanTab>('camera');
  const [captured, setCaptured] = useState<CapturedFile | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);

  // Animated pulse for the capture button
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // ---- Effects ----
  useEffect(() => {
    if (mode === 'document') setActiveTab('document');
    else if (mode === 'photo') setActiveTab('photo');
  }, [mode]);

  // Auto-switch away from camera on web or if not available
  useEffect(() => {
    if (Platform.OS === 'web') {
      setActiveTab('photo');
    }
  }, []);

  // Pulse animation for capture button
  useEffect(() => {
    if (activeTab === 'camera' && !captured && !isSubmitting) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.1,
            duration: 1200,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1200,
            useNativeDriver: true,
          }),
        ]),
      );
      pulse.start();
      return () => pulse.stop();
    }
    pulseAnim.setValue(1);
  }, [activeTab, captured, isSubmitting, pulseAnim]);

  // ---- Handlers ----
  const handleCapture = useCallback(async () => {
    if (!cameraRef.current) return;
    try {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const photo = await cameraRef.current.takePictureAsync({
        quality: 0.8,
        base64: false,
        skipProcessing: false,
      });
      if (photo) {
        setCaptured({ type: 'image', uri: photo.uri });
      }
    } catch (err) {
      Alert.alert('Capture Failed', 'Could not take a photo. Please try again.');
    }
  }, []);

  const handlePickImage = useCallback(async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
      allowsEditing: false,
    });
    if (!result.canceled && result.assets[0]) {
      setCaptured({ type: 'image', uri: result.assets[0].uri });
    }
  }, []);

  const handlePickDocument = useCallback(async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf'],
      copyToCacheDirectory: true,
    });
    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setCaptured({
        type: 'document',
        uri: asset.uri,
        name: asset.name,
        size: asset.size,
      });
    }
  }, []);

  const handleRemove = useCallback(() => {
    setCaptured(null);
  }, []);

  const handleSubmit = useCallback(async () => {
    if (!captured) return;

    setIsSubmitting(true);
    try {
      if (Platform.OS === 'ios') {
        await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else if (Platform.OS === 'android') {
        await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
      const request =
        captured.type === 'image'
          ? { image: captured.uri }
          : { fileUri: captured.uri };

      const response = await api.scanDocument(request);

      // Hand off to the Processing screen (R5), which runs the pipeline and
      // fetches results (Shared Module S1). The captured preview is discarded
      // from the stack so a back gesture returns Home, not a stale scan.
      router.replace({
        pathname: '/processing',
        params: { documentId: response.documentId },
      });
    } catch (err) {
      // Surface the real cause. Without this, "server not reachable" (backend not
      // started, bound to 127.0.0.1 only, or the phone on a different Wi-Fi) looks
      // identical to an upload the server rejected - the generic line hid both.
      const e = err as { message?: string; code?: string; response?: { status?: number } };
      const detail = e?.response?.status
        ? `The server answered with HTTP ${e.response.status}.`
        : e?.code === 'ECONNABORTED'
          ? 'The upload timed out before the server answered.'
          : e?.message ?? 'Unknown error.';
      Alert.alert(
        'Upload Failed',
        `Could not process your document.\n\nReason: ${detail}\n\nMake sure the backend is running and your phone is on the same Wi-Fi.`,
      );
    } finally {
      setIsSubmitting(false);
    }
  }, [captured, router]);

  // ---- Permission states ----
  const isCameraAvailable =
    Platform.OS !== 'web' &&
    permission?.granted === true;

  const showCameraDenied =
    Platform.OS !== 'web' &&
    permission &&
    !permission.granted &&
    activeTab === 'camera' &&
    !captured;

  // =========================================================================
  // Render
  // =========================================================================

  // ---- Submitting overlay ----
  if (isSubmitting) {
    return (
      <View style={styles.container}>
        <View style={styles.submittingContainer}>
          <Animated.View
            style={[styles.submittingIcon, { transform: [{ scale: pulseAnim }] }]}
          >
            <Ionicons name="cloud-upload" size={56} color={Colors.primary} />
          </Animated.View>
          <Text style={styles.submittingTitle}>Uploading Document</Text>
          <Text style={styles.submittingText}>
            Sending your agreement for analysis...
          </Text>
          <View style={styles.submittingBar}>
            <View style={styles.submittingBarFill} />
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* ---- Header ---- */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backButton}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="close" size={26} color={Colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {captured ? 'Preview' : 'Scan / Upload'}
        </Text>
        <View style={styles.backButton} />
      </View>

      {/* ---- Captured Preview ---- */}
      {captured ? (
        <View style={styles.previewContainer}>
          {captured.type === 'image' ? (
            <Image
              source={{ uri: captured.uri }}
              style={styles.previewImage}
              resizeMode="contain"
            />
          ) : (
            <View style={styles.documentPreview}>
              <View style={styles.documentIcon}>
                <Ionicons name="document-text" size={56} color="#E65100" />
              </View>
              <Text style={styles.documentName} numberOfLines={2}>
                {captured.name}
              </Text>
              {captured.size != null && (
                <Text style={styles.documentSize}>
                  {(captured.size / 1024).toFixed(0)} KB
                </Text>
              )}
            </View>
          )}

          <View style={styles.previewActions}>
            <TouchableOpacity
              style={styles.retakeButton}
              onPress={handleRemove}
              activeOpacity={0.7}
            >
              <Ionicons name="refresh" size={18} color={Colors.primary} />
              <Text style={styles.retakeButtonText}>
                {activeTab === 'camera' ? 'Retake' : 'Choose Another'}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.submitButton}
              onPress={handleSubmit}
              activeOpacity={0.85}
            >
              <Ionicons name="arrow-forward" size={20} color="#FFFFFF" />
              <Text style={styles.submitButtonText}>Analyze Document</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : (
        <>
          {/* ---- Tab Selector ---- */}
          <View style={styles.tabBar}>
            {Platform.OS !== 'web' && (
              <TouchableOpacity
                style={[styles.tab, activeTab === 'camera' && styles.activeTab]}
                onPress={() => setActiveTab('camera')}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="camera"
                  size={20}
                  color={activeTab === 'camera' ? Colors.primary : Colors.textLight}
                />
                <Text
                  style={[
                    styles.tabLabel,
                    activeTab === 'camera' && styles.activeTabLabel,
                  ]}
                >
                  Camera
                </Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.tab, activeTab === 'photo' && styles.activeTab]}
              onPress={() => setActiveTab('photo')}
              activeOpacity={0.7}
            >
              <Ionicons
                name="images"
                size={20}
                color={activeTab === 'photo' ? Colors.primary : Colors.textLight}
              />
              <Text
                style={[
                  styles.tabLabel,
                  activeTab === 'photo' && styles.activeTabLabel,
                ]}
              >
                Photo
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tab, activeTab === 'document' && styles.activeTab]}
              onPress={() => setActiveTab('document')}
              activeOpacity={0.7}
            >
              <Ionicons
                name="document-text"
                size={20}
                color={activeTab === 'document' ? Colors.primary : Colors.textLight}
              />
              <Text
                style={[
                  styles.tabLabel,
                  activeTab === 'document' && styles.activeTabLabel,
                ]}
              >
                PDF
              </Text>
            </TouchableOpacity>
          </View>

          {/* ---- Camera Tab ---- */}
          {activeTab === 'camera' && (
            <View style={styles.cameraSection}>
              {showCameraDenied ? (
                <View style={styles.permissionContainer}>
                  <Ionicons
                    name="camera-outline"
                    size={56}
                    color={Colors.textLight}
                  />
                  <Text style={styles.permissionTitle}>Camera Access Required</Text>
                  <Text style={styles.permissionText}>
                    Allow camera access to scan rental agreements directly.
                  </Text>
                  <TouchableOpacity
                    style={styles.permissionButton}
                    onPress={requestPermission}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.permissionButtonText}>
                      Grant Camera Access
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setActiveTab('photo')}
                    style={styles.permissionLink}
                  >
                    <Text style={styles.permissionLinkText}>
                      Or use a photo from gallery
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : isCameraAvailable ? (
                <>
                  <View style={styles.cameraWrapper}>
                    <CameraView
                      ref={cameraRef}
                      style={styles.camera}
                      facing="back"
                      flash="auto"
                      onCameraReady={() => setCameraReady(true)}
                    />
                    {/* Document alignment guide */}
                    <View style={styles.alignmentOverlay} pointerEvents="none">
                      <View style={styles.alignmentFrame}>
                        <View style={[styles.corner, styles.cornerTL]} />
                        <View style={[styles.corner, styles.cornerTR]} />
                        <View style={[styles.corner, styles.cornerBL]} />
                        <View style={[styles.corner, styles.cornerBR]} />
                      </View>
                    </View>
                  </View>
                  <Text style={styles.cameraHint}>
                    Align the agreement within the frame and tap capture
                  </Text>
                  <View style={styles.captureRow}>
                    <View style={styles.captureSpacer} />
                    <TouchableOpacity
                      style={styles.captureButton}
                      onPress={handleCapture}
                      disabled={!cameraReady}
                      activeOpacity={0.7}
                    >
                      <Animated.View
                        style={[
                          styles.captureOuter,
                          { transform: [{ scale: pulseAnim }] },
                        ]}
                      >
                        <View style={styles.captureInner} />
                      </Animated.View>
                    </TouchableOpacity>
                    <View style={styles.captureSpacer} />
                  </View>
                </>
              ) : (
                <View style={styles.permissionContainer}>
                  <Ionicons
                    name="camera-outline"
                    size={56}
                    color={Colors.textLight}
                  />
                  <Text style={styles.permissionTitle}>Camera Not Available</Text>
                  <Text style={styles.permissionText}>
                    Camera is not supported on this platform.
                  </Text>
                  <TouchableOpacity
                    style={styles.permissionButton}
                    onPress={() => setActiveTab('photo')}
                    activeOpacity={0.85}
                  >
                    <Text style={styles.permissionButtonText}>
                      Use Photo Instead
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          )}

          {/* ---- Photo Tab ---- */}
          {activeTab === 'photo' && (
            <ScrollView
              style={styles.pickerSection}
              contentContainerStyle={styles.pickerContent}
            >
              <View style={styles.pickerCard}>
                <View style={styles.pickerIconCircle}>
                  <Ionicons name="images" size={48} color={Colors.primary} />
                </View>
                <Text style={styles.pickerTitle}>Choose from Gallery</Text>
                <Text style={styles.pickerDescription}>
                  Select a clear photo of your rental agreement.{'\n'}
                  Make sure all text is readable and well-lit.
                </Text>
                <TouchableOpacity
                  style={styles.pickerButton}
                  onPress={handlePickImage}
                  activeOpacity={0.85}
                >
                  <Ionicons name="folder-open" size={20} color="#FFFFFF" />
                  <Text style={styles.pickerButtonText}>Open Gallery</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.tipsSection}>
                <Text style={styles.tipsTitle}>Tips for best results</Text>
                <View style={styles.tipRow}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.safe} />
                  <Text style={styles.tipText}>Place the document on a flat, dark surface</Text>
                </View>
                <View style={styles.tipRow}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.safe} />
                  <Text style={styles.tipText}>Ensure good lighting without shadows</Text>
                </View>
                <View style={styles.tipRow}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.safe} />
                  <Text style={styles.tipText}>Capture all pages of the agreement</Text>
                </View>
                <View style={styles.tipRow}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.safe} />
                  <Text style={styles.tipText}>Avoid blurry or tilted photos</Text>
                </View>
              </View>
            </ScrollView>
          )}

          {/* ---- Document / PDF Tab ---- */}
          {activeTab === 'document' && (
            <ScrollView
              style={styles.pickerSection}
              contentContainerStyle={styles.pickerContent}
            >
              <View style={styles.pickerCard}>
                <View style={[styles.pickerIconCircle, { backgroundColor: '#FFF3E0' }]}>
                  <Ionicons name="document-text" size={48} color="#E65100" />
                </View>
                <Text style={styles.pickerTitle}>Upload PDF File</Text>
                <Text style={styles.pickerDescription}>
                  Choose a rental agreement PDF from your device.{'\n'}
                  Supported format: PDF files only.
                </Text>
                <TouchableOpacity
                  style={[styles.pickerButton, { backgroundColor: '#E65100' }]}
                  onPress={handlePickDocument}
                  activeOpacity={0.85}
                >
                  <Ionicons name="cloud-upload" size={20} color="#FFFFFF" />
                  <Text style={styles.pickerButtonText}>Browse Files</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.tipsSection}>
                <Text style={styles.tipsTitle}>Supported files</Text>
                <View style={styles.tipRow}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.safe} />
                  <Text style={styles.tipText}>PDF format (.pdf)</Text>
                </View>
                <View style={styles.tipRow}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.safe} />
                  <Text style={styles.tipText}>Scanned or digital documents</Text>
                </View>
                <View style={styles.tipRow}>
                  <Ionicons name="checkmark-circle" size={16} color={Colors.safe} />
                  <Text style={styles.tipText}>Maximum recommended size: 10 MB</Text>
                </View>
              </View>
            </ScrollView>
          )}
        </>
      )}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.xxl,
    paddingBottom: Spacing.sm,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: FontSize.lg,
    fontWeight: '600',
    color: Colors.text,
  },

  // Tab bar
  tabBar: {
    flexDirection: 'row',
    marginHorizontal: Spacing.md,
    marginTop: Spacing.sm,
    marginBottom: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.xs,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.sm + 2,
    borderRadius: BorderRadius.sm,
    gap: 6,
  },
  activeTab: {
    backgroundColor: '#E3F2FD',
  },
  tabLabel: {
    fontSize: FontSize.sm,
    fontWeight: '500',
    color: Colors.textLight,
  },
  activeTabLabel: {
    color: Colors.primary,
    fontWeight: '600',
  },

  // Camera
  cameraSection: {
    flex: 1,
  },
  cameraWrapper: {
    flex: 1,
    marginHorizontal: Spacing.md,
    borderRadius: BorderRadius.lg,
    overflow: 'hidden',
  },
  camera: {
    flex: 1,
  },
  alignmentOverlay: {
    ...StyleSheet.absoluteFill,
    justifyContent: 'center',
    alignItems: 'center',
  },
  alignmentFrame: {
    width: '82%',
    height: '72%',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.35)',
    borderRadius: BorderRadius.md,
    borderStyle: 'dashed',
  },
  corner: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderColor: Colors.primary,
  },
  cornerTL: {
    top: -2,
    left: -2,
    borderTopWidth: 3,
    borderLeftWidth: 3,
    borderTopLeftRadius: BorderRadius.md,
  },
  cornerTR: {
    top: -2,
    right: -2,
    borderTopWidth: 3,
    borderRightWidth: 3,
    borderTopRightRadius: BorderRadius.md,
  },
  cornerBL: {
    bottom: -2,
    left: -2,
    borderBottomWidth: 3,
    borderLeftWidth: 3,
    borderBottomLeftRadius: BorderRadius.md,
  },
  cornerBR: {
    bottom: -2,
    right: -2,
    borderBottomWidth: 3,
    borderRightWidth: 3,
    borderBottomRightRadius: BorderRadius.md,
  },
  cameraHint: {
    textAlign: 'center',
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  captureRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
  captureSpacer: {
    flex: 1,
  },
  captureButton: {
    width: 72,
    height: 72,
    justifyContent: 'center',
    alignItems: 'center',
  },
  captureOuter: {
    width: 72,
    height: 72,
    borderRadius: 36,
    borderWidth: 3,
    borderColor: Colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  captureInner: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.primary,
  },

  // Permission denied / not available
  permissionContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
    paddingBottom: Spacing.xxl,
  },
  permissionTitle: {
    fontSize: FontSize.lg,
    fontWeight: '600',
    color: Colors.text,
    marginTop: Spacing.md,
  },
  permissionText: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
    lineHeight: 20,
  },
  permissionButton: {
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 4,
    borderRadius: BorderRadius.sm,
    marginTop: Spacing.lg,
  },
  permissionButtonText: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: '600',
  },
  permissionLink: {
    marginTop: Spacing.md,
  },
  permissionLinkText: {
    color: Colors.primary,
    fontSize: FontSize.sm,
    fontWeight: '500',
  },

  // Photo / Document picker sections
  pickerSection: {
    flex: 1,
  },
  pickerContent: {
    padding: Spacing.md,
    paddingTop: Spacing.sm,
  },
  pickerCard: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  pickerIconCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: '#E3F2FD',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  pickerTitle: {
    fontSize: FontSize.xl,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  pickerDescription: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: Spacing.lg,
  },
  pickerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm + 4,
    borderRadius: BorderRadius.sm,
    gap: Spacing.sm,
  },
  pickerButtonText: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: '600',
  },

  // Tips section
  tipsSection: {
    marginTop: Spacing.lg,
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  tipsTitle: {
    fontSize: FontSize.sm,
    fontWeight: '600',
    color: Colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: Spacing.sm,
  },
  tipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xs + 2,
  },
  tipText: {
    fontSize: FontSize.sm,
    color: Colors.text,
    flex: 1,
  },

  // Preview
  previewContainer: {
    flex: 1,
    padding: Spacing.md,
  },
  previewImage: {
    flex: 1,
    borderRadius: BorderRadius.lg,
    backgroundColor: '#000',
  },
  documentPreview: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.xl,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  documentIcon: {
    marginBottom: Spacing.md,
  },
  documentName: {
    fontSize: FontSize.lg,
    fontWeight: '600',
    color: Colors.text,
    textAlign: 'center',
  },
  documentSize: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  previewActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  retakeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.sm + 4,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.sm,
    backgroundColor: '#E3F2FD',
    gap: 6,
    minWidth: 120,
  },
  retakeButtonText: {
    color: Colors.primary,
    fontSize: FontSize.sm,
    fontWeight: '600',
  },
  submitButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.sm + 4,
    borderRadius: BorderRadius.sm,
    backgroundColor: Colors.primary,
    gap: Spacing.sm,
  },
  submitButtonText: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: '600',
  },

  // Submitting state
  submittingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.xl,
  },
  submittingIcon: {
    marginBottom: Spacing.lg,
  },
  submittingTitle: {
    fontSize: FontSize.xl,
    fontWeight: '600',
    color: Colors.text,
  },
  submittingText: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
  },
  submittingBar: {
    width: 200,
    height: 4,
    backgroundColor: Colors.border,
    borderRadius: 2,
    marginTop: Spacing.lg,
    overflow: 'hidden',
  },
  submittingBarFill: {
    width: '60%',
    height: '100%',
    backgroundColor: Colors.primary,
    borderRadius: 2,
  },
});
