import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { BarChart3, Home, Package, Store } from 'lucide-react-native';
import {
  BUYER_COLORS,
  BUYER_TRANSLATIONS,
  BuyerTab,
  formatNumber,
  Language,
} from '@krishi/shared';

type BuyerBottomNavProps = {
  activeTab: BuyerTab;
  lang: Language;
  activeOrderCount: number;
  onSelectTab: (tab: BuyerTab) => void;
};

export function BuyerBottomNav({
  activeTab,
  lang,
  activeOrderCount,
  onSelectTab,
}: BuyerBottomNavProps) {
  const nav = BUYER_TRANSLATIONS[lang].nav;

  const items: { id: BuyerTab; label: string; icon: typeof Home }[] = [
    { id: 'home', label: nav.home, icon: Home },
    { id: 'orders', label: nav.orders, icon: Package },
    { id: 'insights', label: nav.insights, icon: BarChart3 },
    { id: 'store', label: nav.store, icon: Store },
  ];

  return (
    <View style={styles.wrapper}>
      <View style={styles.bar}>
        {items.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const showBadge = item.id === 'orders' && activeOrderCount > 0;

          return (
            <TouchableOpacity
              key={item.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              activeOpacity={0.78}
              style={styles.tab}
              onPress={() => onSelectTab(item.id)}
            >
              <View style={[styles.pill, active && styles.pillActive]}>
                <Icon
                  color={active ? BUYER_COLORS.white : BUYER_COLORS.textMuted}
                  size={18}
                  strokeWidth={active ? 2.3 : 2}
                />
                {active ? (
                  <Text style={styles.pillLabelActive}>{item.label}</Text>
                ) : null}
                {showBadge && !active ? (
                  <View style={styles.badge}>
                    <Text style={styles.badgeText}>
                      {formatNumber(activeOrderCount)}
                    </Text>
                  </View>
                ) : null}
              </View>
              {!active ? <Text style={styles.label}>{item.label}</Text> : null}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    backgroundColor: BUYER_COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: BUYER_COLORS.border,
    paddingBottom: Platform.OS === 'ios' ? 6 : 8,
    paddingTop: 10,
    paddingHorizontal: 12,
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    position: 'relative',
  },
  pillActive: {
    backgroundColor: BUYER_COLORS.navy,
  },
  pillLabelActive: {
    color: BUYER_COLORS.white,
    fontSize: 12,
    fontWeight: '800',
  },
  label: {
    fontSize: 11,
    fontWeight: '600',
    color: BUYER_COLORS.textMuted,
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: 2,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 8,
    backgroundColor: BUYER_COLORS.navy,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: BUYER_COLORS.surface,
  },
  badgeText: {
    color: BUYER_COLORS.white,
    fontSize: 9,
    fontWeight: '800',
  },
});
