import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Map, Package, Volume2, Wallet } from 'lucide-react-native';
import {
  formatNumber,
  Language,
  RIDER_COLORS,
  RIDER_TRANSLATIONS,
  RiderTab,
} from '@krishi/shared';

type RiderBottomNavProps = {
  activeTab: RiderTab;
  lang: Language;
  pendingCount: number;
  onSelectTab: (tab: RiderTab) => void;
  onVoiceGuide: () => void;
};

export function RiderBottomNav({
  activeTab,
  lang,
  pendingCount,
  onSelectTab,
  onVoiceGuide,
}: RiderBottomNavProps) {
  const t = RIDER_TRANSLATIONS[lang];
  const nav = t.nav;
  const vb = t.voiceBar;

  const items: { id: RiderTab; label: string; icon: typeof Package }[] = [
    { id: 'trips', label: nav.trips, icon: Package },
    { id: 'route', label: nav.route, icon: Map },
    { id: 'earnings', label: nav.earnings, icon: Wallet },
  ];

  return (
    <View style={styles.outerWrap}>
      {/* Persistent Deep Teal Audio Guide Bar */}
      <View style={styles.voiceBarWrap}>
        <TouchableOpacity
          activeOpacity={0.86}
          style={styles.voiceBar}
          onPress={onVoiceGuide}
        >
          <View style={styles.micBadge}>
            <Volume2 color={RIDER_COLORS.white} size={20} strokeWidth={2.2} />
          </View>
          <View style={styles.voiceTextCol}>
            <Text style={styles.voiceTitle}>{vb.title}</Text>
            <Text style={styles.voiceSub}>{vb.subtitle}</Text>
          </View>
        </TouchableOpacity>
      </View>

      <View style={styles.bar}>
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const showBadge = item.id === 'trips' && pendingCount > 0;

          return (
            <TouchableOpacity
              key={item.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              activeOpacity={0.78}
              style={styles.tab}
              onPress={() => onSelectTab(item.id)}
            >
              <View style={[styles.tabPill, active && styles.tabPillActive]}>
                <View style={styles.iconWrap}>
                  <Icon
                    color={active ? RIDER_COLORS.teal : RIDER_COLORS.textMuted}
                    size={20}
                    strokeWidth={active ? 2.4 : 2}
                  />
                  {showBadge ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>
                        {formatNumber(pendingCount)}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[styles.label, active && styles.labelActive]}>
                  {item.label}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerWrap: {
    backgroundColor: RIDER_COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: RIDER_COLORS.border,
    paddingBottom: Platform.OS === 'ios' ? 4 : 6,
  },
  voiceBarWrap: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
    backgroundColor: RIDER_COLORS.bg,
  },
  voiceBar: {
    backgroundColor: RIDER_COLORS.teal,
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  micBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceTextCol: { flex: 1 },
  voiceTitle: {
    color: RIDER_COLORS.white,
    fontSize: 15,
    fontWeight: '800',
  },
  voiceSub: {
    color: '#D4E6E5',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 8,
    paddingHorizontal: 12,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
  },
  tabPill: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 20,
    paddingVertical: 6,
    borderRadius: 16,
    minWidth: 78,
  },
  tabPillActive: {
    backgroundColor: RIDER_COLORS.surfaceTint,
  },
  iconWrap: { position: 'relative' },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: RIDER_COLORS.textMuted,
  },
  labelActive: {
    color: RIDER_COLORS.teal,
    fontWeight: '800',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 8,
    backgroundColor: RIDER_COLORS.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: RIDER_COLORS.white,
    fontSize: 9,
    fontWeight: '800',
  },
});
