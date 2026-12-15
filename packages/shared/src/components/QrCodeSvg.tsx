import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import QRCode from 'qrcode';
import Svg, { Path, Rect } from 'react-native-svg';

type QrCodeSvgProps = {
  value: string;
  size?: number;
  color?: string;
  backgroundColor?: string;
  caption?: string;
};

/**
 * Renders a standards-compliant ISO/IEC 18004 QR code using `qrcode` +
 * `react-native-svg`, compatible with Expo Web, iOS, and Android.
 */
export function QrCodeSvg({
  value,
  size = 132,
  color = '#0F172A',
  backgroundColor = '#FFFFFF',
  caption,
}: QrCodeSvgProps) {
  const { pathData, moduleCount } = useMemo(() => {
    const safeValue = value.trim() || 'ankur://lot';
    const qr = QRCode.create(safeValue, { errorCorrectionLevel: 'M' });
    const count = qr.modules.size;
    const data = qr.modules.data;
    const quietZone = 2;
    const total = count + quietZone * 2;
    const parts: string[] = [];

    for (let r = 0; r < count; r += 1) {
      for (let c = 0; c < count; c += 1) {
        if (data[r * count + c]) {
          const x = c + quietZone;
          const y = r + quietZone;
          parts.push(`M${x},${y}h1v1h-1z`);
        }
      }
    }

    return {
      pathData: parts.join(''),
      moduleCount: total,
    };
  }, [value]);

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.frame,
          {
            width: size,
            height: size,
            backgroundColor,
          },
        ]}
      >
        <Svg
          width={size - 12}
          height={size - 12}
          viewBox={`0 0 ${moduleCount} ${moduleCount}`}
        >
          <Rect x={0} y={0} width={moduleCount} height={moduleCount} fill={backgroundColor} />
          <Path d={pathData} fill={color} />
        </Svg>
      </View>
      {caption ? <Text style={styles.caption}>{caption}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    gap: 6,
  },
  frame: {
    borderRadius: 14,
    padding: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  caption: {
    fontSize: 12,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: 0.6,
  },
});
