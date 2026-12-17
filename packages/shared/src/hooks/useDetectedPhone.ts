import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NativeModules, PermissionsAndroid, Platform } from 'react-native';
import { formatLocalBdPhone, normalizeBdMsisdnClient } from '../services/applinkAuthService';

const DETECTED_PHONE_STORAGE_KEY = '@ankur/detected_phone';

async function readNativeDevicePhoneHint(): Promise<string | null> {
  if (Platform.OS === 'web') {
    return null;
  }

  try {
    if (Platform.OS === 'android') {
      const perm = PermissionsAndroid.PERMISSIONS.READ_PHONE_NUMBERS;
      if (perm) {
        const granted = await PermissionsAndroid.request(perm);
        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          return null;
        }
      }
    }

    const modules = NativeModules as Record<string, Record<string, unknown> | undefined>;
    const candidateGetters = [
      modules.RNDeviceInfo?.getPhoneNumber,
      modules.SimCardsManager?.getSimCards,
      modules.AnkurDevicePhone?.getLine1Number,
    ];

    for (const getter of candidateGetters) {
      if (typeof getter === 'function') {
        const result = await Promise.resolve((getter as () => unknown)());
        if (typeof result === 'string' && normalizeBdMsisdnClient(result)) {
          return formatLocalBdPhone(result);
        }
        if (Array.isArray(result) && result.length > 0) {
          const first = result[0] as Record<string, unknown> | undefined;
          const num =
            typeof first?.phoneNumber === 'string'
              ? first.phoneNumber
              : typeof first?.number === 'string'
              ? first.number
              : '';
          if (normalizeBdMsisdnClient(num)) {
            return formatLocalBdPhone(num);
          }
        }
      }
    }
  } catch {
    // Ignore native module absence in Expo Go / simulators
  }

  return null;
}

export async function rememberDevicePhone(phone: string): Promise<void> {
  const formatted = formatLocalBdPhone(phone);
  if (!normalizeBdMsisdnClient(formatted)) return;
  try {
    await AsyncStorage.setItem(DETECTED_PHONE_STORAGE_KEY, formatted);
  } catch {
    // Non-blocking storage write
  }
}

export function useDetectedPhone() {
  const isPhoneDevice = Platform.OS !== 'web';
  const [detectedPhone, setDetectedPhone] = useState<string | null>(null);
  const [detecting, setDetecting] = useState<boolean>(isPhoneDevice);

  useEffect(() => {
    if (!isPhoneDevice) {
      return;
    }

    let active = true;

    async function detect() {
      try {
        const nativeHint = await readNativeDevicePhoneHint();
        if (nativeHint && active) {
          setDetectedPhone(nativeHint);
          return;
        }
        const stored = await AsyncStorage.getItem(DETECTED_PHONE_STORAGE_KEY);
        if (stored && normalizeBdMsisdnClient(stored) && active) {
          setDetectedPhone(formatLocalBdPhone(stored));
        }
      } finally {
        if (active) {
          setDetecting(false);
        }
      }
    }

    void detect();
    return () => {
      active = false;
    };
  }, [isPhoneDevice]);

  return {
    isPhoneDevice,
    detectedPhone,
    detecting,
  };
}
