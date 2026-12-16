import React, { useEffect, useState } from 'react';
import {
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Camera, Check, Mic, Volume2 } from 'lucide-react-native';
import {
  cardShadow,
  COLORS,
  DateTimeSchedulePicker,
  getDefaultScheduleSelection,
  Language,
  PRODUCT_IMAGES,
  ProductId,
  ScheduleSelection,
  startListening,
  stopListening,
} from '@krishi/shared';
import { ProductCameraCapture } from '../components/ProductCameraCapture';
import { ScreenHeader } from '../components/ScreenHeader';
import { SellCropDraft } from '../agent/types';
import {
  FARMER_COPY,
  formatFarmerNumber,
  ListedHarvest,
} from '../farmerContent';

type AddHarvestScreenProps = {
  lang: Language;
  isSpeaking: boolean;
  agentDraft?: SellCropDraft | null;
  cameraOpen?: boolean;
  cameraCaptureSignal?: number;
  onCameraCaptured?: (photoUri: string) => void;
  onCameraSkipped?: () => void;
  onCameraClose?: () => void;
  onChangeLang: (lang: Language) => void;
  onBack: () => void;
  onSpeak: (text: string) => void;
  onConfirmHarvest: (harvest: ListedHarvest) => void;
};

const CROP_OPTIONS: {
  id: ProductId;
  name: string;
  nameBn: string;
}[] = [
  { id: 'tomato', name: 'Tomato', nameBn: 'টমেটো' },
  { id: 'potato', name: 'Potato', nameBn: 'আলু' },
  { id: 'onion', name: 'Onion', nameBn: 'পেঁয়াজ' },
  { id: 'eggplant', name: 'Eggplant', nameBn: 'বেগুন' },
];

function toAsciiDigits(text: string): string {
  const bnDigits = '০১২৩৪৫৬৭৮৯';
  return text.replace(/[০-৯]/g, (ch) => String(bnDigits.indexOf(ch)));
}

export function AddHarvestScreen({
  lang,
  isSpeaking,
  agentDraft = null,
  cameraOpen = false,
  cameraCaptureSignal = 0,
  onCameraCaptured,
  onCameraSkipped,
  onCameraClose,
  onChangeLang,
  onBack,
  onSpeak,
  onConfirmHarvest,
}: AddHarvestScreenProps) {
  const [productId, setProductId] = useState<ProductId | null>(null);
  const [cropName, setCropName] = useState('');
  const [kgText, setKgText] = useState('');
  const [priceText, setPriceText] = useState('');
  const [capturedPhotoUri, setCapturedPhotoUri] = useState<string | null>(null);
  const [manualCameraOpen, setManualCameraOpen] = useState(false);
  const [photoSkipped, setPhotoSkipped] = useState(false);
  const [harvestSchedule, setHarvestSchedule] = useState<ScheduleSelection>(() =>
    getDefaultScheduleSelection(0)
  );
  const [isListening, setIsListening] = useState(false);
  const [spokenText, setSpokenText] = useState<string | null>(null);
  const [sttError, setSttError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const effectiveProductId = productId ?? agentDraft?.productId ?? null;
  const effectiveCropName =
    cropName ||
    (lang === 'bn' ? agentDraft?.cropNameBn : agentDraft?.cropName) ||
    agentDraft?.cropName ||
    '';
  const effectiveKgText = kgText || (agentDraft?.kg ? String(agentDraft.kg) : '');
  const effectivePriceText =
    priceText || (agentDraft?.pricePerKg ? String(agentDraft.pricePerKg) : '');
  const effectivePhotoUri = capturedPhotoUri || agentDraft?.photoUri || null;
  const effectiveHasPhoto = Boolean(effectivePhotoUri || agentDraft?.hasPhoto);
  const isCameraVisible = Boolean(cameraOpen || manualCameraOpen);

  const copy = FARMER_COPY[lang].addHarvest;
  const selectedPreset =
    CROP_OPTIONS.find((c) => c.id === effectiveProductId) ?? null;

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, []);

  const handleSelectCrop = (crop: (typeof CROP_OPTIONS)[number]) => {
    setProductId(crop.id);
    setCropName(lang === 'bn' ? crop.nameBn : crop.name);
    setFormError(null);
  };

  const handleVoiceInput = () => {
    if (isListening) {
      stopListening();
      setIsListening(false);
      return;
    }

    setSttError(null);
    setFormError(null);
    setIsListening(true);

    startListening(lang, {
      onInterim: (text) => setSpokenText(text),
      onResult: (text) => {
        setIsListening(false);
        setSpokenText(text);
        const lower = text.toLowerCase();

        let matchedPreset: (typeof CROP_OPTIONS)[number] | null = null;
        if (lower.includes('আলু') || lower.includes('potato')) {
          matchedPreset = CROP_OPTIONS[1];
        } else if (lower.includes('পেঁয়াজ') || lower.includes('onion')) {
          matchedPreset = CROP_OPTIONS[2];
        } else if (lower.includes('বেগুন') || lower.includes('eggplant')) {
          matchedPreset = CROP_OPTIONS[3];
        } else if (lower.includes('টমেটো') || lower.includes('tomato')) {
          matchedPreset = CROP_OPTIONS[0];
        }

        if (matchedPreset) {
          setProductId(matchedPreset.id);
          setCropName(lang === 'bn' ? matchedPreset.nameBn : matchedPreset.name);
        } else {
          const cleanedName = toAsciiDigits(text)
            .replace(/\d+/g, '')
            .replace(/কেজি|kg|টাকা|taka|দাম|আছে/gi, '')
            .trim();
          if (cleanedName) {
            setCropName(cleanedName);
          }
        }

        const ascii = toAsciiDigits(text);
        const nums = ascii.match(/\d+/g);
        if (nums && nums[0]) {
          const parsedKg = Number(nums[0]);
          if (!Number.isNaN(parsedKg) && parsedKg > 0) {
            setKgText(String(parsedKg));
          }
        }
        if (nums && nums[1]) {
          const parsedPrice = Number(nums[1]);
          if (!Number.isNaN(parsedPrice) && parsedPrice > 0) {
            setPriceText(String(parsedPrice));
          }
        }
      },
      onError: (msg) => {
        setIsListening(false);
        setSttError(msg);
      },
      onEnd: () => setIsListening(false),
    });
  };

  const handleOpenCamera = () => {
    setFormError(null);
    setManualCameraOpen(true);
    onSpeak(
      lang === 'bn'
        ? 'ক্যামেরা খোলা হয়েছে। অনুগ্রহ করে ফসলের একটি ছবি তুলুন।'
        : 'Camera opened. Please capture a photo of your crop.'
    );
  };

  const handleConfirm = () => {
    const trimmedCrop = effectiveCropName.trim();
    const kgNum = Number(toAsciiDigits(effectiveKgText).replace(/[^\d.]/g, ''));
    const priceNum = Number(toAsciiDigits(effectivePriceText).replace(/[^\d.]/g, ''));

    if (!trimmedCrop || !Number.isFinite(kgNum) || kgNum <= 0 || !Number.isFinite(priceNum) || priceNum <= 0) {
      setFormError(
        lang === 'bn'
          ? 'অনুগ্রহ করে ফসলের নাম, সঠিক পরিমাণ (কেজি) এবং কেজি প্রতি দাম দিন।'
          : 'Please enter crop name, quantity (kg), and price per kg.'
      );
      return;
    }

    if (!effectiveHasPhoto && !photoSkipped) {
      setFormError(null);
      setManualCameraOpen(true);
      onSpeak(
        lang === 'bn'
          ? 'ফসল যোগ করার আগে ক্যামেরা দিয়ে একটি ছবি তুলুন অথবা বাদ দিন।'
          : 'Please capture a product photo with the camera before adding, or skip.'
      );
      return;
    }

    setFormError(null);
    const resolvedId: ProductId = effectiveProductId ?? 'tomato';
    const cropEn = selectedPreset ? selectedPreset.name : trimmedCrop;
    const cropBn = selectedPreset ? selectedPreset.nameBn : trimmedCrop;

    onConfirmHarvest({
      id: `h-${Date.now()}`,
      productId: resolvedId,
      crop: cropEn,
      cropBn,
      kg: Math.round(kgNum),
      pricePerKg: Math.round(priceNum),
      quote: `${Math.round(kgNum)} kg ${cropEn} • ${harvestSchedule.en}`,
      quoteBn: `${formatFarmerNumber(Math.round(kgNum), 'bn')} কেজি ${cropBn} • ${harvestSchedule.bn}`,
      hasPhoto: effectiveHasPhoto,
      photoUri: effectivePhotoUri ?? undefined,
      listedAt: new Date().toISOString(),
    });
  };

  const promptTitle = spokenText
    ? copy.youSaid
    : lang === 'bn'
      ? 'ভয়েসে ফসল যোগ করুন'
      : 'Speak to fill details';
  const promptBody =
    spokenText ||
    (lang === 'bn'
      ? 'মাইকে চাপ দিয়ে ফসলের নাম, পরিমাণ ও দাম বলুন অথবা নিচে লিখুন।'
      : 'Tap the mic to speak crop, quantity & price, or enter below.');

  return (
    <View style={styles.screen}>
      <ScreenHeader
        title={copy.title}
        subtitle={copy.subtitle}
        lang={lang}
        isSpeaking={isSpeaking}
        onChangeLang={onChangeLang}
        onBack={onBack}
        onSpeakPress={() => onSpeak(promptBody)}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity
          activeOpacity={0.84}
          style={styles.transcriptCard}
          onPress={() => onSpeak(promptBody)}
        >
          <View style={styles.speakerBadge}>
            <Volume2 color={COLORS.primaryDark} size={20} strokeWidth={2.2} />
          </View>
          <View style={styles.transcriptCol}>
            <Text style={styles.youSaidLabel}>{promptTitle}</Text>
            <Text style={spokenText ? styles.quoteText : styles.promptSubText}>
              {promptBody}
            </Text>
          </View>
        </TouchableOpacity>

        {sttError ? (
          <Text style={styles.errorText}>{sttError}</Text>
        ) : null}

        {/* Quick Crop Chips (none preselected) */}
        <View style={styles.cropRow}>
          {CROP_OPTIONS.map((crop) => {
            const active = crop.id === effectiveProductId;
            return (
              <TouchableOpacity
                key={crop.id}
                activeOpacity={0.82}
                style={[styles.cropPill, active && styles.cropPillActive]}
                onPress={() => handleSelectCrop(crop)}
              >
                <Text
                  style={[styles.cropPillText, active && styles.cropPillTextActive]}
                >
                  {lang === 'bn' ? crop.nameBn : crop.name}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <ProductCameraCapture
          visible={isCameraVisible}
          lang={lang}
          captureSignal={cameraCaptureSignal}
          onCaptured={(uri) => {
            setCapturedPhotoUri(uri);
            setManualCameraOpen(false);
            setPhotoSkipped(false);
            if (cameraOpen && onCameraCaptured) {
              onCameraCaptured(uri);
            } else {
              onSpeak(copy.photoAddedSpeech);
            }
          }}
          onSkip={() => {
            setManualCameraOpen(false);
            setPhotoSkipped(true);
            if (cameraOpen && onCameraSkipped) {
              onCameraSkipped();
            }
          }}
          onClose={() => {
            setManualCameraOpen(false);
            onCameraClose?.();
          }}
        />

        <View style={styles.previewCard}>
          {effectiveProductId || effectivePhotoUri ? (
            <View style={styles.imageFrame}>
              <Image
                source={
                  effectivePhotoUri
                    ? { uri: effectivePhotoUri }
                    : PRODUCT_IMAGES[effectiveProductId ?? 'tomato']
                }
                style={styles.cropImage}
                resizeMode="cover"
              />

              <TouchableOpacity
                activeOpacity={0.84}
                style={[styles.photoBtn, effectiveHasPhoto && styles.photoBtnDone]}
                onPress={handleOpenCamera}
              >
                {effectiveHasPhoto ? (
                  <Check color={COLORS.primaryDark} size={16} strokeWidth={2.5} />
                ) : (
                  <Camera color={COLORS.primaryDark} size={16} strokeWidth={2.2} />
                )}
                <Text style={styles.photoBtnText}>
                  {effectiveHasPhoto ? copy.photoAdded : copy.addPhoto}
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}

          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              {lang === 'bn' ? 'ফসলের নাম' : 'Crop Name'}
            </Text>
            <TextInput
              style={styles.input}
              value={effectiveCropName}
              onChangeText={(val) => {
                setCropName(val);
                setFormError(null);
              }}
              placeholder={lang === 'bn' ? 'যেমন: টমেটো' : 'e.g. Tomato'}
              placeholderTextColor={COLORS.textMuted}
            />
          </View>

          <View style={styles.twoColRow}>
            <View style={[styles.fieldGroup, { flex: 1 }]}>
              <Text style={styles.fieldLabel}>
                {lang === 'bn' ? 'পরিমাণ (কেজি)' : 'Quantity (kg)'}
              </Text>
              <TextInput
                style={styles.input}
                value={effectiveKgText}
                onChangeText={(val) => {
                  setKgText(val);
                  setFormError(null);
                }}
                keyboardType="numeric"
                placeholder={lang === 'bn' ? 'যেমন: ৫০' : 'e.g. 50'}
                placeholderTextColor={COLORS.textMuted}
              />
            </View>

            <View style={[styles.fieldGroup, { flex: 1 }]}>
              <Text style={styles.fieldLabel}>
                {lang === 'bn' ? 'দাম (৳ / কেজি)' : 'Price (৳ / kg)'}
              </Text>
              <TextInput
                style={styles.input}
                value={effectivePriceText}
                onChangeText={(val) => {
                  setPriceText(val);
                  setFormError(null);
                }}
                keyboardType="numeric"
                placeholder={lang === 'bn' ? 'যেমন: ৪০' : 'e.g. 40'}
                placeholderTextColor={COLORS.textMuted}
              />
            </View>
          </View>

          {!effectiveProductId && !effectivePhotoUri ? (
            <TouchableOpacity
              activeOpacity={0.84}
              style={[styles.photoInlineBtn, effectiveHasPhoto && styles.photoBtnDone]}
              onPress={handleOpenCamera}
            >
              {effectiveHasPhoto ? (
                <Check color={COLORS.primaryDark} size={16} strokeWidth={2.5} />
              ) : (
                <Camera color={COLORS.primaryDark} size={16} strokeWidth={2.2} />
              )}
              <Text style={styles.photoBtnText}>
                {effectiveHasPhoto ? copy.photoAdded : copy.addPhoto}
              </Text>
            </TouchableOpacity>
          ) : null}

          {formError ? <Text style={styles.errorText}>{formError}</Text> : null}
        </View>

        <DateTimeSchedulePicker
          lang={lang}
          value={harvestSchedule}
          onChange={setHarvestSchedule}
          title={lang === 'bn' ? 'ফসল তোলার ও দেওয়ার সময়' : 'Harvest & Availability Schedule'}
          accentColor={COLORS.primaryDark}
          softColor={COLORS.surfaceMuted}
          borderColor={COLORS.border}
        />

        <TouchableOpacity
          activeOpacity={0.82}
          style={[
            styles.retryBtn,
            isListening && { borderWidth: 2, borderColor: COLORS.primaryDark },
          ]}
          onPress={handleVoiceInput}
        >
          <Mic color={COLORS.primaryDark} size={18} strokeWidth={2.2} />
          <Text style={styles.retryBtnText}>
            {isListening
              ? lang === 'bn'
                ? 'শুনছি... বলুন'
                : 'Listening... speak crop & kg'
              : lang === 'bn'
                ? 'ভয়েসে ফসল, পরিমাণ ও দাম বলুন'
                : 'Speak crop, quantity & price'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.86}
          style={styles.confirmBtn}
          onPress={handleConfirm}
        >
          <Check color={COLORS.white} size={20} strokeWidth={2.5} />
          <Text style={styles.confirmBtnText}>{copy.confirmBtn}</Text>
        </TouchableOpacity>

        <Text style={styles.warningNote}>{copy.warningNote}</Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 24,
    gap: 14,
  },
  transcriptCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: COLORS.primarySoft,
    borderRadius: 22,
    padding: 16,
  },
  speakerBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  transcriptCol: {
    flex: 1,
    gap: 2,
  },
  youSaidLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  quoteText: {
    fontSize: 17,
    fontWeight: '900',
    color: COLORS.text,
  },
  promptSubText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  cropRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  cropPill: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cropPillActive: {
    backgroundColor: COLORS.primaryDark,
    borderColor: COLORS.primaryDark,
  },
  cropPillText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textSecondary,
  },
  cropPillTextActive: {
    color: COLORS.white,
  },
  previewCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 26,
    padding: 16,
    gap: 14,
    ...cardShadow,
  },
  imageFrame: {
    width: '100%',
    height: 170,
    borderRadius: 20,
    overflow: 'hidden',
    backgroundColor: COLORS.surfaceWarm,
    position: 'relative',
  },
  cropImage: {
    width: '100%',
    height: '100%',
  },
  photoBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: COLORS.primarySoft,
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 9,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    ...cardShadow,
  },
  photoInlineBtn: {
    backgroundColor: COLORS.primarySoft,
    borderRadius: 14,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  photoBtnDone: {
    backgroundColor: '#D6EAD2',
  },
  photoBtnText: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.primaryDark,
  },
  fieldGroup: {
    gap: 6,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 10,
  },
  input: {
    backgroundColor: COLORS.bg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    height: 46,
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  errorText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: COLORS.danger,
  },
  retryBtn: {
    backgroundColor: COLORS.surface,
    height: 52,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    ...cardShadow,
  },
  retryBtnText: {
    fontSize: 15,
    fontWeight: '800',
    color: COLORS.text,
  },
  confirmBtn: {
    backgroundColor: COLORS.primaryDark,
    height: 54,
    borderRadius: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  confirmBtnText: {
    fontSize: 16,
    fontWeight: '800',
    color: COLORS.white,
  },
  warningNote: {
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
});
