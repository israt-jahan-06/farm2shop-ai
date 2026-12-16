import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { CheckCircle2, QrCode, ScanLine } from 'lucide-react-native';
import { Language } from '../types';
import { generateLotQrData, verifyLotQrInput } from '../services/qrService';
import { QrCodeSvg } from './QrCodeSvg';

type QrVerifyBoxProps = {
  lang: Language;
  orderId: string;
  crop: string;
  kg: number;
  lotCode?: string | null;
  qrPayload?: string | null;
  isVerified: boolean;
  verifiedAt?: string | null;
  accentColor: string;
  softColor: string;
  borderColor: string;
  title: string;
  subtitle: string;
  showQrPreview?: boolean;
  onVerifySuccess: () => Promise<void> | void;
};

export function QrVerifyBox({
  lang,
  orderId,
  crop,
  kg,
  lotCode,
  qrPayload,
  isVerified,
  verifiedAt,
  accentColor,
  softColor,
  borderColor,
  title,
  subtitle,
  showQrPreview = true,
  onVerifySuccess,
}: QrVerifyBoxProps) {
  const generated = useMemo(
    () => generateLotQrData({ orderId, crop, kg }),
    [orderId, crop, kg]
  );
  const resolvedLotCode = lotCode || generated.lotCode;
  const resolvedPayload = qrPayload || generated.qrPayload;

  const [codeInput, setCodeInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [verifying, setVerifying] = useState(false);

  const handleVerify = async (rawToCheck?: string) => {
    const candidate = (rawToCheck ?? codeInput).trim();
    const result = verifyLotQrInput(candidate, { orderId, kg });
    if (!result.valid) {
      if (result.reason === 'empty') {
        setErrorMsg(
          lang === 'bn'
            ? 'লট QR কোড বা কোড নম্বর লিখুন।'
            : 'Enter or scan the lot QR code first.'
        );
      } else if (result.reason === 'wrong_order') {
        setErrorMsg(
          lang === 'bn'
            ? 'এই QR কোডটি অন্য অর্ডারের সাথে যুক্ত।'
            : 'This QR code belongs to a different order.'
        );
      } else if (result.reason === 'weight_mismatch') {
        setErrorMsg(
          lang === 'bn'
            ? 'QR-এর ওজন এই অর্ডারের সাথে মিলছে না।'
            : 'Weight in QR payload does not match this order.'
        );
      } else {
        setErrorMsg(
          lang === 'bn'
            ? 'অবৈধ QR কোড বা স্বাক্ষর মেলেনি।'
            : 'Invalid QR code or signature mismatch.'
        );
      }
      return;
    }

    setErrorMsg(null);
    setVerifying(true);
    try {
      await onVerifySuccess();
    } catch {
      setErrorMsg(
        lang === 'bn'
          ? 'যাচাই সংরক্ষণ করা যায়নি, আবার চেষ্টা করুন।'
          : 'Could not save verification. Please try again.'
      );
    } finally {
      setVerifying(false);
    }
  };

  return (
    <View style={[styles.card, { borderColor }]}>
      <View style={styles.topRow}>
        <View style={[styles.iconBox, { backgroundColor: softColor }]}>
          <QrCode color={accentColor} size={20} strokeWidth={2.2} />
        </View>
        <View style={styles.titleCol}>
          <Text style={[styles.title, { color: accentColor }]}>{title}</Text>
          <Text style={styles.subtitle}>{subtitle}</Text>
        </View>
        {isVerified ? (
          <View style={styles.verifiedBadge}>
            <CheckCircle2 color="#15803D" size={14} strokeWidth={2.5} />
            <Text style={styles.verifiedText}>
              {lang === 'bn' ? 'যাচাইকৃত' : 'Verified'}
            </Text>
          </View>
        ) : null}
      </View>

      {showQrPreview ? (
        <View style={[styles.qrPreviewWrap, { backgroundColor: softColor }]}>
          <QrCodeSvg
            value={resolvedPayload}
            size={122}
            color={accentColor}
            caption={resolvedLotCode}
          />
        </View>
      ) : null}

      {isVerified ? (
        <View style={styles.verifiedInfoBox}>
          <Text style={styles.verifiedInfoText}>
            {lang === 'bn'
              ? `লট ${resolvedLotCode} সফলভাবে QR যাচাই হয়েছে`
              : `Lot ${resolvedLotCode} verified via QR`}
            {verifiedAt ? ` • ${new Date(verifiedAt).toLocaleTimeString()}` : ''}
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.inputRow}>
            <TextInput
              value={codeInput}
              onChangeText={(txt) => {
                setCodeInput(txt);
                if (errorMsg) setErrorMsg(null);
              }}
              placeholder={
                lang === 'bn'
                  ? `কোড লিখুন (যেমন: ${resolvedLotCode})`
                  : `Enter lot code or QR (e.g. ${resolvedLotCode})`
              }
              placeholderTextColor="#94A3B8"
              autoCapitalize="characters"
              style={[styles.input, { borderColor }]}
            />
            <TouchableOpacity
              activeOpacity={0.85}
              style={[styles.verifyBtn, { backgroundColor: accentColor }]}
              disabled={verifying}
              onPress={() => void handleVerify()}
            >
              {verifying ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <Text style={styles.verifyBtnText}>
                  {lang === 'bn' ? 'যাচাই' : 'Verify'}
                </Text>
              )}
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            activeOpacity={0.8}
            style={[styles.quickScanBtn, { borderColor }]}
            disabled={verifying}
            onPress={() => {
              setCodeInput(resolvedPayload);
              void handleVerify(resolvedPayload);
            }}
          >
            <ScanLine color={accentColor} size={15} strokeWidth={2.2} />
            <Text style={[styles.quickScanText, { color: accentColor }]}>
              {lang === 'bn'
                ? `ট্যাগ স্ক্যান করুন (${resolvedLotCode})`
                : `Scan Lot Tag (${resolvedLotCode})`}
            </Text>
          </TouchableOpacity>

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 15,
    gap: 12,
    borderWidth: 1,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 14,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  verifiedText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#15803D',
  },
  qrPreviewWrap: {
    borderRadius: 16,
    paddingVertical: 14,
    alignItems: 'center',
  },
  verifiedInfoBox: {
    backgroundColor: '#F0FDF4',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  verifiedInfoText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#166534',
  },
  inputRow: {
    flexDirection: 'row',
    gap: 8,
  },
  input: {
    flex: 1,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 12.5,
    fontWeight: '700',
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  verifyBtn: {
    height: 42,
    paddingHorizontal: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verifyBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  quickScanBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 38,
    borderRadius: 12,
    borderWidth: 1,
    backgroundColor: '#F8FAFC',
  },
  quickScanText: {
    fontSize: 12,
    fontWeight: '800',
  },
  errorText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B91C1C',
  },
});
