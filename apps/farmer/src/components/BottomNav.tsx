import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Headphones, Home, Mic, Package, Wallet } from 'lucide-react-native';
import { COLORS, Language, Screen, TRANSLATIONS } from '@krishi/shared';
import { formatFarmerNumber } from '../farmerContent';

type BottomNavProps = {
  activeScreen: Screen;
  lang: Language;
  pendingCount: number;
  listening: boolean;
  hideVoiceBar?: boolean;
  onNavigate: (screen: Screen) => void;
  onVoicePress: () => void;
};

export function BottomNav({
  activeScreen,
  lang,
  pendingCount,
  listening,
  hideVoiceBar = false,
  onNavigate,
  onVoicePress,
}: BottomNavProps) {
  const t = TRANSLATIONS[lang];
  const nav = t.nav;
  const vb = t.voiceBar;

  const navItems: { id: Screen; label: string; icon: typeof Home }[] = [
    { id: 'home', label: nav.home, icon: Home },
    { id: 'orders', label: nav.orders, icon: Package },
    { id: 'money', label: nav.money, icon: Wallet },
    { id: 'help', label: nav.help, icon: Headphones },
  ];

  return (
    <View style={styles.outerWrap}>
      {!hideVoiceBar ? (
        <View style={styles.voiceBarWrap}>
          <TouchableOpacity
            activeOpacity={0.86}
            style={[styles.voiceBar, listening && styles.voiceBarActive]}
            onPress={onVoicePress}
          >
            <View style={styles.micBadge}>
              <Mic color={COLORS.white} size={20} strokeWidth={2.2} />
            </View>
            <View style={styles.voiceTextCol}>
              <Text style={styles.voiceTitle}>
                {listening ? vb.listeningTitle : vb.title}
              </Text>
              <Text style={styles.voiceSub}>
                {listening ? vb.listeningSub : vb.subtitle}
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* 4-Tab Navigation with Soft Sage Active Pill */}
      <View style={styles.bar}>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeScreen === item.id;
          const showBadge = item.id === 'orders' && pendingCount > 0;

          return (
            <TouchableOpacity
              key={item.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: isActive }}
              activeOpacity={0.75}
              style={styles.tab}
              onPress={() => onNavigate(item.id)}
            >
              <View style={[styles.tabPill, isActive && styles.tabPillActive]}>
                <View style={styles.iconWrap}>
                  <Icon
                    color={isActive ? COLORS.primary : COLORS.textMuted}
                    size={20}
                    strokeWidth={isActive ? 2.4 : 2}
                  />
                  {showBadge ? (
                    <View style={styles.badge}>
                      <Text style={styles.badgeText}>
                        {formatFarmerNumber(pendingCount, lang)}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text style={[styles.label, isActive && styles.labelActive]}>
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
    backgroundColor: COLORS.surface,
    paddingBottom: Platform.OS === 'ios' ? 18 : 8,
  },
  voiceBarWrap: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 8,
    backgroundColor: COLORS.bg,
  },
  voiceBar: {
    backgroundColor: COLORS.primaryDark,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  voiceBarActive: {
    backgroundColor: COLORS.primaryMid,
  },
  micBadge: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  voiceTextCol: {
    flex: 1,
  },
  voiceTitle: {
    color: COLORS.white,
    fontSize: 15,
    fontWeight: '800',
  },
  voiceSub: {
    color: '#D5E5D2',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 1,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 8,
    paddingHorizontal: 10,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
  },
  tabPill: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
    minWidth: 68,
  },
  tabPillActive: {
    backgroundColor: COLORS.primarySoft,
  },
  iconWrap: {
    position: 'relative',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  labelActive: {
    color: COLORS.primary,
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
    backgroundColor: COLORS.danger,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.surface,
  },
  badgeText: {
    color: COLORS.white,
    fontSize: 9,
    fontWeight: '800',
  },
});
