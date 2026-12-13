import React, { useState } from 'react';
import {
  Linking,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  Bell,
  ChevronRight,
  CreditCard,
  LogOut,
  Pencil,
  PhoneCall,
  Store,
  Users,
} from 'lucide-react-native';
import {
  BUYER_COLORS,
  BUYER_STORE,
  BUYER_TRANSLATIONS,
  buyerCardShadow,
  Language,
  SUPPORT_PHONE,
  UserProfile,
} from '@krishi/shared';
import { BuyerHeader } from '../components/BuyerHeader';

type BuyerStoreScreenProps = {
  lang: Language;
  profile: UserProfile | null;
  isSpeaking: boolean;
  onChangeLang: (lang: Language) => void;
  onMicPress: () => void;
  onSpeak: (text: string) => void;
  onSignOut: () => void;
};

export function BuyerStoreScreen({
  lang,
  profile,
  isSpeaking,
  onChangeLang,
  onMicPress,
  onSpeak,
  onSignOut,
}: BuyerStoreScreenProps) {
  const [readAloudEnabled, setReadAloudEnabled] = useState(true);
  const [viewMode, setViewMode] = useState<'simple' | 'detailed'>('simple');

  const b = BUYER_TRANSLATIONS[lang];
  const s = b.store;

  const settingsRows = [
    { icon: Users, title: s.branchesTitle, sub: s.branchesSub },
    { icon: CreditCard, title: s.paymentsTitle, sub: s.paymentsSub },
    { icon: Bell, title: s.alertsTitle, sub: s.alertsSub },
  ];

  return (
    <View style={styles.screen}>
      <BuyerHeader
        lang={lang}
        isSpeaking={isSpeaking}
        onChangeLang={onChangeLang}
        onMicPress={onMicPress}
        onSpeakPress={() => onSpeak(s.title)}
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View>
          <Text style={styles.pageTitle}>{s.title}</Text>
          <Text style={styles.pageSub}>{s.subtitle}</Text>
        </View>

        {/* Store Card */}
        <View style={styles.storeCard}>
          <View style={styles.storeIcon}>
            <Store color={BUYER_COLORS.navy} size={22} strokeWidth={2.2} />
          </View>
          <View style={styles.storeBody}>
            <Text style={styles.storeName}>
              {profile?.shopName ||
                (lang === 'bn' ? BUYER_STORE.nameBn : BUYER_STORE.name)}
            </Text>
            <Text style={styles.storeBranch}>
              {profile?.fullName
                ? `${profile.fullName}${profile.email ? ` • ${profile.email}` : ''}`
                : lang === 'bn'
                  ? BUYER_STORE.branchBn
                  : BUYER_STORE.branch}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.editBtn}
            onPress={() =>
              onSpeak(
                profile?.shopName ||
                  (lang === 'bn' ? BUYER_STORE.nameBn : BUYER_STORE.name)
              )
            }
          >
            <Pencil color={BUYER_COLORS.navy} size={16} strokeWidth={2.2} />
          </TouchableOpacity>
        </View>

        {/* Language & Read Aloud */}
        <View style={styles.card}>
          <Text style={styles.label}>{s.language}</Text>
          <View style={styles.segRow}>
            <TouchableOpacity
              style={[styles.segBtn, lang === 'bn' && styles.segBtnActive]}
              onPress={() => onChangeLang('bn')}
            >
              <Text
                style={[styles.segText, lang === 'bn' && styles.segTextActive]}
              >
                বাংলা
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.segBtn, lang === 'en' && styles.segBtnActive]}
              onPress={() => onChangeLang('en')}
            >
              <Text
                style={[styles.segText, lang === 'en' && styles.segTextActive]}
              >
                English
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.switchRow}>
            <Text style={styles.switchLabel}>{s.readAloud}</Text>
            <Switch
              value={readAloudEnabled}
              onValueChange={setReadAloudEnabled}
              trackColor={{ false: '#CBD5E1', true: BUYER_COLORS.navy }}
              thumbColor={BUYER_COLORS.white}
            />
          </View>
        </View>

        {/* Choose your view */}
        <View style={styles.card}>
          <Text style={styles.label}>{s.viewMode}</Text>
          <View style={styles.segRow}>
            <TouchableOpacity
              style={[
                styles.segBtn,
                viewMode === 'simple' && styles.segBtnActive,
              ]}
              onPress={() => setViewMode('simple')}
            >
              <Text
                style={[
                  styles.segText,
                  viewMode === 'simple' && styles.segTextActive,
                ]}
              >
                {s.simple}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.segBtn,
                viewMode === 'detailed' && styles.segBtnActive,
              ]}
              onPress={() => setViewMode('detailed')}
            >
              <Text
                style={[
                  styles.segText,
                  viewMode === 'detailed' && styles.segTextActive,
                ]}
              >
                {s.detailed}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Branches, Payments, Alerts List */}
        <View style={styles.listCard}>
          {settingsRows.map((row, idx) => {
            const Icon = row.icon;
            return (
              <React.Fragment key={row.title}>
                {idx > 0 ? <View style={styles.divider} /> : null}
                <TouchableOpacity
                  activeOpacity={0.78}
                  style={styles.listRow}
                  onPress={() => onSpeak(`${row.title}. ${row.sub}`)}
                >
                  <View style={styles.listIcon}>
                    <Icon color={BUYER_COLORS.navy} size={18} strokeWidth={2.2} />
                  </View>
                  <View style={styles.listBody}>
                    <Text style={styles.listTitle}>{row.title}</Text>
                    <Text style={styles.listSub}>{row.sub}</Text>
                  </View>
                  <ChevronRight color={BUYER_COLORS.textMuted} size={18} />
                </TouchableOpacity>
              </React.Fragment>
            );
          })}
        </View>

        <TouchableOpacity
          activeOpacity={0.88}
          style={styles.primaryBtn}
          onPress={() => Linking.openURL(`tel:${SUPPORT_PHONE}`)}
        >
          <PhoneCall color={BUYER_COLORS.white} size={18} strokeWidth={2.2} />
          <Text style={styles.primaryBtnText}>{s.callSupport}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          activeOpacity={0.85}
          style={styles.signOutBtn}
          onPress={onSignOut}
        >
          <LogOut color={BUYER_COLORS.danger} size={18} strokeWidth={2.2} />
          <Text style={styles.signOutBtnText}>
            {lang === 'bn' ? 'সাইন আউট করুন' : 'Sign Out'}
          </Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 4,
    paddingBottom: 92,
    gap: 14,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
    letterSpacing: -0.4,
  },
  pageSub: {
    fontSize: 12,
    fontWeight: '600',
    color: BUYER_COLORS.textMuted,
    marginTop: 2,
  },
  storeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: BUYER_COLORS.surfaceTint,
    borderRadius: 20,
    padding: 15,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
  },
  storeIcon: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: BUYER_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeBody: { flex: 1 },
  storeName: {
    fontSize: 17,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  storeBranch: {
    fontSize: 12,
    fontWeight: '600',
    color: BUYER_COLORS.textSecondary,
    marginTop: 2,
  },
  editBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: BUYER_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: BUYER_COLORS.surface,
    borderRadius: 20,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
    ...buyerCardShadow,
  },
  label: {
    fontSize: 13,
    fontWeight: '800',
    color: BUYER_COLORS.textSecondary,
  },
  segRow: {
    flexDirection: 'row',
    gap: 8,
  },
  segBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: BUYER_COLORS.surfaceTint,
    alignItems: 'center',
  },
  segBtnActive: {
    backgroundColor: BUYER_COLORS.navy,
  },
  segText: {
    fontSize: 13,
    fontWeight: '700',
    color: BUYER_COLORS.navy,
  },
  segTextActive: {
    color: BUYER_COLORS.white,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 4,
  },
  switchLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: BUYER_COLORS.navy,
    flex: 1,
  },
  listCard: {
    backgroundColor: BUYER_COLORS.surface,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: BUYER_COLORS.border,
    ...buyerCardShadow,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  listIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: BUYER_COLORS.surfaceTint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listBody: { flex: 1 },
  listTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: BUYER_COLORS.navy,
  },
  listSub: {
    fontSize: 12,
    fontWeight: '600',
    color: BUYER_COLORS.textMuted,
    marginTop: 1,
  },
  divider: {
    height: 1,
    backgroundColor: BUYER_COLORS.border,
  },
  primaryBtn: {
    backgroundColor: BUYER_COLORS.navy,
    height: 52,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    ...buyerCardShadow,
  },
  primaryBtnText: {
    color: BUYER_COLORS.white,
    fontSize: 15,
    fontWeight: '800',
  },
  signOutBtn: {
    backgroundColor: BUYER_COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: BUYER_COLORS.peachBorder,
    height: 48,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  signOutBtnText: {
    color: BUYER_COLORS.danger,
    fontSize: 14.5,
    fontWeight: '800',
  },
});
