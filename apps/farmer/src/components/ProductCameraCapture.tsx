import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import { Camera, ImagePlus, SkipForward, X } from 'lucide-react-native';
import { COLORS, Language } from '@krishi/shared';

type ProductCameraCaptureProps = {
  visible: boolean;
  lang: Language;
  captureSignal?: number;
  onCaptured: (photoUri: string) => void;
  onSkip: () => void;
  onClose: () => void;
};

type WebStreamLike = {
  getTracks: () => { stop: () => void }[];
};

type WebVideoElementLike = {
  srcObject: WebStreamLike | null;
  videoWidth: number;
  videoHeight: number;
  play?: () => Promise<void>;
};

export function ProductCameraCapture({
  visible,
  lang,
  captureSignal = 0,
  onCaptured,
  onSkip,
  onClose,
}: ProductCameraCaptureProps) {
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [nativePermission, requestNativePermission] = useCameraPermissions();

  const nativeCameraRef = useRef<CameraView | null>(null);
  const videoRef = useRef<WebVideoElementLike | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<WebStreamLike | null>(null);
  const handledSignalRef = useRef(captureSignal);

  const stopWebCamera = useCallback(() => {
    const stream = streamRef.current;
    if (stream) {
      for (const track of stream.getTracks()) {
        try {
          track.stop();
        } catch {
          // ignore
        }
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  // Request native camera permission automatically when camera card opens
  useEffect(() => {
    if (!visible || Platform.OS === 'web') return;
    if (!nativePermission?.granted && nativePermission?.canAskAgain !== false) {
      void requestNativePermission();
    }
  }, [visible, nativePermission?.granted, nativePermission?.canAskAgain, requestNativePermission]);

  useEffect(() => {
    if (!visible || Platform.OS !== 'web') {
      stopWebCamera();
      return;
    }

    const nav =
      typeof navigator !== 'undefined' ? navigator : undefined;
    if (!nav?.mediaDevices?.getUserMedia) {
      Promise.resolve().then(() => {
        setCameraReady(false);
        setCameraError(
          lang === 'bn'
            ? 'সরাসরি ক্যামেরা পাওয়া যায়নি। নিচে থেকে ছবি তুলুন বা আপলোড করুন।'
            : 'Live camera preview unavailable. Tap Upload / Camera below.'
        );
      });
      return;
    }

    let cancelled = false;
    nav.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then((stream) => {
        if (cancelled) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        streamRef.current = stream as unknown as WebStreamLike;
        if (videoRef.current) {
          videoRef.current.srcObject = stream as unknown as WebStreamLike;
          void videoRef.current.play?.();
        }
        setCameraError(null);
        setCameraReady(true);
      })
      .catch(() => {
        if (cancelled) return;
        setCameraReady(false);
        setCameraError(
          lang === 'bn'
            ? 'ক্যামেরার অনুমতি পাওয়া যায়নি। নিচে থেকে ফোনের ক্যামেরা বা গ্যালারি দিয়ে ছবি দিন।'
            : 'Camera permission unavailable. Use the Camera / Upload button below.'
        );
      });

    return () => {
      cancelled = true;
      stopWebCamera();
    };
  }, [visible, lang, stopWebCamera]);

  const handleOpenFileOrNativeGallery = useCallback(async () => {
    if (Platform.OS === 'web') {
      fileInputRef.current?.click();
      return;
    }
    setBusy(true);
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setCameraError(
          lang === 'bn'
            ? 'গ্যালারির অনুমতি দেওয়া হয়নি।'
            : 'Photo library permission denied.'
        );
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.75,
      });
      if (!res.canceled && res.assets[0]?.uri) {
        onCaptured(res.assets[0].uri);
      }
    } finally {
      setBusy(false);
    }
  }, [lang, onCaptured]);

  const handleCapture = useCallback(async () => {
    if (Platform.OS === 'web') {
      const video = videoRef.current;
      if (video && cameraReady && video.videoWidth > 0 && video.videoHeight > 0) {
        const canvas = document.createElement('canvas');
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video as unknown as CanvasImageSource, 0, 0);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
          stopWebCamera();
          onCaptured(dataUrl);
          return;
        }
      }
      fileInputRef.current?.click();
      return;
    }

    // Native in-app CameraView capture (stays inside app, never exits to external camera)
    setBusy(true);
    try {
      if (!nativePermission?.granted) {
        const granted = await requestNativePermission();
        if (!granted.granted) {
          setCameraError(
            lang === 'bn'
              ? 'ক্যামেরার অনুমতি পাওয়া যায়নি। গ্যালারি থেকে ছবি দিন।'
              : 'Camera permission denied. Choose a photo from Gallery.'
          );
          return;
        }
      }
      const cam = nativeCameraRef.current;
      if (cam) {
        const photo = await cam.takePictureAsync({ quality: 0.75 });
        if (photo?.uri) {
          setCameraError(null);
          onCaptured(photo.uri);
          return;
        }
      }
      setCameraError(
        lang === 'bn'
          ? 'ছবি তোলা যায়নি, আবার চেষ্টা করুন বা গ্যালারি ব্যবহার করুন।'
          : 'Could not capture photo. Try again or use Gallery.'
      );
    } catch {
      setCameraError(
        lang === 'bn'
          ? 'ক্যামেরা থেকে ছবি তোলা যায়নি। গ্যালারি ব্যবহার করুন।'
          : 'Camera capture failed. Please use Gallery.'
      );
    } finally {
      setBusy(false);
    }
  }, [
    cameraReady,
    lang,
    nativePermission,
    onCaptured,
    requestNativePermission,
    stopWebCamera,
  ]);

  useEffect(() => {
    if (!visible) return;
    if (captureSignal > 0 && captureSignal !== handledSignalRef.current) {
      handledSignalRef.current = captureSignal;
      void handleCapture();
    }
  }, [captureSignal, visible, handleCapture]);

  if (!visible) return null;

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <Camera color={COLORS.primaryDark} size={18} strokeWidth={2.3} />
          <Text style={styles.title}>
            {lang === 'bn' ? 'ফসলের ছবি তুলুন' : 'Capture Product Photo'}
          </Text>
        </View>
        <TouchableOpacity
          activeOpacity={0.8}
          style={styles.closeBtn}
          onPress={() => {
            stopWebCamera();
            onClose();
          }}
        >
          <X color={COLORS.textSecondary} size={15} strokeWidth={2.4} />
        </TouchableOpacity>
      </View>

      <Text style={styles.subtitle}>
        {lang === 'bn'
          ? 'ক্রেতার আস্থার জন্য ফসলের একটি তাজা ছবি তুলুন (অথবা "ছবি তুলুন" বলুন)'
          : 'Snap a fresh photo of your harvest for buyers (or say "take photo")'}
      </Text>

      {Platform.OS === 'web' ? (
        <View style={styles.previewFrame}>
          {cameraReady ? (
            React.createElement('video', {
              ref: videoRef,
              autoPlay: true,
              playsInline: true,
              muted: true,
              style: {
                width: '100%',
                height: 190,
                objectFit: 'cover',
                borderRadius: 14,
                backgroundColor: '#0F172A',
              },
            })
          ) : (
            <View style={styles.placeholderBox}>
              <Camera color={COLORS.primaryDark} size={30} strokeWidth={2} />
              <Text style={styles.placeholderText}>
                {cameraError ||
                  (lang === 'bn'
                    ? 'ক্যামেরা চালু হচ্ছে...'
                    : 'Starting camera...')}
              </Text>
            </View>
          )}
          {React.createElement('input', {
            ref: fileInputRef,
            type: 'file',
            accept: 'image/*',
            capture: 'environment',
            style: { display: 'none' },
            onChange: (ev: { target: { files?: FileList | null; value: string } }) => {
              const file = ev.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () => {
                if (typeof reader.result === 'string') {
                  stopWebCamera();
                  onCaptured(reader.result);
                }
              };
              reader.readAsDataURL(file);
              ev.target.value = '';
            },
          })}
        </View>
      ) : nativePermission?.granted ? (
        <View style={styles.previewFrame}>
          <CameraView
            ref={nativeCameraRef}
            style={styles.nativeCamera}
            facing="back"
          />
        </View>
      ) : (
        <View style={styles.nativePreviewBox}>
          <Camera color={COLORS.primaryDark} size={32} strokeWidth={2} />
          <Text style={styles.placeholderText}>
            {cameraError ||
              (lang === 'bn'
                ? 'ক্যামেরার অনুমতি দিলে এখানে লাইভ প্রিভিউ দেখাবে'
                : 'Grant camera permission for live preview')}
          </Text>
        </View>
      )}

      {cameraError && Platform.OS !== 'web' && nativePermission?.granted ? (
        <Text style={styles.errorText}>{cameraError}</Text>
      ) : null}

      <View style={styles.actionsRow}>
        <TouchableOpacity
          activeOpacity={0.86}
          style={styles.captureBtn}
          disabled={busy}
          onPress={() => void handleCapture()}
        >
          {busy ? (
            <ActivityIndicator color={COLORS.white} size="small" />
          ) : (
            <>
              <Camera color={COLORS.white} size={16} strokeWidth={2.4} />
              <Text style={styles.captureBtnText}>
                {lang === 'bn' ? 'ছবি তুলুন' : 'Capture Photo'}
              </Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.82}
          style={styles.galleryBtn}
          disabled={busy}
          onPress={() => void handleOpenFileOrNativeGallery()}
        >
          <ImagePlus color={COLORS.primaryDark} size={16} strokeWidth={2.2} />
          <Text style={styles.galleryBtnText}>
            {lang === 'bn' ? 'গ্যালারি' : 'Upload'}
          </Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        activeOpacity={0.8}
        style={styles.skipRow}
        onPress={() => {
          stopWebCamera();
          onSkip();
        }}
      >
        <SkipForward color={COLORS.textMuted} size={14} strokeWidth={2.2} />
        <Text style={styles.skipText}>
          {lang === 'bn'
            ? 'ছবি ছাড়াই এগিয়ে যান (বাদ দিন)'
            : 'Continue without photo (Skip)'}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surfaceWarm,
    borderRadius: 18,
    padding: 13,
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.primaryDark,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  previewFrame: {
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: COLORS.surfaceMuted,
  },
  nativeCamera: {
    width: '100%',
    height: 200,
  },
  placeholderBox: {
    height: 130,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    gap: 8,
  },
  nativePreviewBox: {
    height: 110,
    borderRadius: 14,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    gap: 8,
  },
  placeholderText: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  errorText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.danger,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  captureBtn: {
    flex: 1.5,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.primaryDark,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  captureBtnText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '800',
  },
  galleryBtn: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  galleryBtnText: {
    color: COLORS.primaryDark,
    fontSize: 12.5,
    fontWeight: '800',
  },
  skipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 4,
  },
  skipText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
});
