import React, { useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Calendar, Clock } from 'lucide-react-native';
import { Language } from '../types';

export type ScheduleSelection = {
  en: string;
  bn: string;
  dateIso: string;
  timeEn: string;
  timeBn: string;
};

type TimeOption = {
  id: string;
  en: string;
  bn: string;
};

const TIME_OPTIONS: TimeOption[] = [
  { id: 't1', en: '7:00 - 8:00 AM', bn: 'সকাল ৭:০০-৮:০০' },
  { id: 't2', en: '8:00 - 9:00 AM', bn: 'সকাল ৮:০০-৯:০০' },
  { id: 't3', en: '10:00 - 11:00 AM', bn: 'সকাল ১০:০০-১১:০০' },
  { id: 't4', en: '2:00 - 3:00 PM', bn: 'দুপুর ২:০০-৩:০০' },
  { id: 't5', en: '5:00 - 6:00 PM', bn: 'বিকাল ৫:০০-৬:০০' },
  { id: 't6', en: '7:00 - 8:00 PM', bn: 'সন্ধ্যা ৭:০০-৮:০০' },
];

const MONTHS_EN = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const MONTHS_BN = [
  'জানু',
  'ফেব্রু',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টে',
  'অক্টো',
  'নভে',
  'ডিসে',
];

function toBnDigits(input: string | number): string {
  const bn = '০১২৩৪৫৬৭৮৯';
  return String(input).replace(/\d/g, (d) => bn[Number(d)] ?? d);
}

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function formatScheduleFromDate(
  date: Date,
  timeEn: string,
  timeBn: string,
  dayOffset?: number
): ScheduleSelection {
  const dayNum = date.getDate();
  const monthIdx = date.getMonth();
  const dateEn =
    dayOffset === 0
      ? `Today (${dayNum} ${MONTHS_EN[monthIdx]})`
      : dayOffset === 1
        ? `Tomorrow (${dayNum} ${MONTHS_EN[monthIdx]})`
        : `${dayNum} ${MONTHS_EN[monthIdx]}`;

  const dateBn =
    dayOffset === 0
      ? `আজ (${toBnDigits(dayNum)} ${MONTHS_BN[monthIdx]})`
      : dayOffset === 1
        ? `আগামীকাল (${toBnDigits(dayNum)} ${MONTHS_BN[monthIdx]})`
        : `${toBnDigits(dayNum)} ${MONTHS_BN[monthIdx]}`;

  return {
    en: `${dateEn} • ${timeEn}`,
    bn: `${dateBn} • ${timeBn}`,
    dateIso: toIsoDate(date),
    timeEn,
    timeBn,
  };
}

export function getDefaultScheduleSelection(dayOffset = 1): ScheduleSelection {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  return formatScheduleFromDate(d, TIME_OPTIONS[1].en, TIME_OPTIONS[1].bn, dayOffset);
}

type DateTimeSchedulePickerProps = {
  lang: Language;
  value: ScheduleSelection;
  onChange: (next: ScheduleSelection) => void;
  title?: string;
  subtitle?: string;
  accentColor: string;
  softColor: string;
  borderColor: string;
};

export function DateTimeSchedulePicker({
  lang,
  value,
  onChange,
  title,
  subtitle,
  accentColor,
  softColor,
  borderColor,
}: DateTimeSchedulePickerProps) {
  const [expanded, setExpanded] = useState(false);
  const [customDateInput, setCustomDateInput] = useState(value.dateIso);
  const [customTimeInput, setCustomTimeInput] = useState('');

  const upcomingDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, offset) => {
      const d = new Date();
      d.setDate(d.getDate() + offset);
      const iso = toIsoDate(d);
      const dayNum = d.getDate();
      const monthIdx = d.getMonth();
      const labelEn =
        offset === 0
          ? `Today (${dayNum} ${MONTHS_EN[monthIdx]})`
          : offset === 1
            ? `Tomorrow (${dayNum} ${MONTHS_EN[monthIdx]})`
            : `${dayNum} ${MONTHS_EN[monthIdx]}`;
      const labelBn =
        offset === 0
          ? `আজ (${toBnDigits(dayNum)} ${MONTHS_BN[monthIdx]})`
          : offset === 1
            ? `আগামীকাল (${toBnDigits(dayNum)} ${MONTHS_BN[monthIdx]})`
            : `${toBnDigits(dayNum)} ${MONTHS_BN[monthIdx]}`;
      return { offset, date: d, iso, labelEn, labelBn };
    });
  }, []);

  const handleSelectDay = (day: (typeof upcomingDays)[number]) => {
    setCustomDateInput(day.iso);
    onChange(
      formatScheduleFromDate(day.date, value.timeEn, value.timeBn, day.offset)
    );
  };

  const handleSelectTime = (opt: TimeOption) => {
    setCustomTimeInput('');
    const matchedDay = upcomingDays.find((d) => d.iso === value.dateIso);
    const parsedDate = matchedDay
      ? matchedDay.date
      : new Date(`${value.dateIso}T09:00:00`);
    const safeDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
    onChange(
      formatScheduleFromDate(safeDate, opt.en, opt.bn, matchedDay?.offset)
    );
  };

  const handleApplyCustom = () => {
    const trimmedDate = customDateInput.trim();
    const parsed = new Date(`${trimmedDate}T09:00:00`);
    const matchedDay = upcomingDays.find((d) => d.iso === trimmedDate);
    const targetDate = !Number.isNaN(parsed.getTime())
      ? parsed
      : matchedDay?.date ?? new Date();
    const customT = customTimeInput.trim();
    const nextTimeEn = customT || value.timeEn;
    const nextTimeBn = customT || value.timeBn;
    onChange(
      formatScheduleFromDate(
        targetDate,
        nextTimeEn,
        nextTimeBn,
        matchedDay?.offset
      )
    );
  };

  return (
    <View style={[styles.card, { borderColor }]}>
      <TouchableOpacity
        activeOpacity={0.82}
        style={styles.summaryRow}
        onPress={() => setExpanded((v) => !v)}
      >
        <View style={[styles.iconBox, { backgroundColor: softColor }]}>
          <Calendar color={accentColor} size={18} strokeWidth={2.2} />
        </View>
        <View style={styles.summaryCol}>
          {title ? <Text style={styles.kicker}>{title}</Text> : null}
          <Text style={[styles.selectedText, { color: accentColor }]}>
            {lang === 'bn' ? value.bn : value.en}
          </Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        <View style={[styles.changePill, { backgroundColor: softColor }]}>
          <Text style={[styles.changePillText, { color: accentColor }]}>
            {expanded
              ? lang === 'bn'
                ? 'বন্ধ'
                : 'Done'
              : lang === 'bn'
                ? 'তারিখ/সময়'
                : 'Change'}
          </Text>
        </View>
      </TouchableOpacity>

      {expanded ? (
        <View style={styles.pickerBody}>
          <Text style={styles.sectionLabel}>
            {lang === 'bn' ? 'তারিখ নির্বাচন করুন' : 'Choose Date'}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {upcomingDays.map((day) => {
              const active = value.dateIso === day.iso;
              return (
                <TouchableOpacity
                  key={day.iso}
                  activeOpacity={0.82}
                  style={[
                    styles.chip,
                    { backgroundColor: softColor, borderColor },
                    active && { backgroundColor: accentColor, borderColor: accentColor },
                  ]}
                  onPress={() => handleSelectDay(day)}
                >
                  <Text
                    style={[
                      styles.chipText,
                      { color: accentColor },
                      active && styles.chipTextActive,
                    ]}
                  >
                    {lang === 'bn' ? day.labelBn : day.labelEn}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <Text style={styles.sectionLabel}>
            {lang === 'bn' ? 'সময় নির্বাচন করুন' : 'Choose Time Window'}
          </Text>
          <View style={styles.timeGrid}>
            {TIME_OPTIONS.map((opt) => {
              const active = value.timeEn === opt.en;
              return (
                <TouchableOpacity
                  key={opt.id}
                  activeOpacity={0.82}
                  style={[
                    styles.chip,
                    { backgroundColor: softColor, borderColor },
                    active && { backgroundColor: accentColor, borderColor: accentColor },
                  ]}
                  onPress={() => handleSelectTime(opt)}
                >
                  <Clock
                    color={active ? '#FFFFFF' : accentColor}
                    size={12}
                    strokeWidth={2.2}
                  />
                  <Text
                    style={[
                      styles.chipText,
                      { color: accentColor },
                      active && styles.chipTextActive,
                    ]}
                  >
                    {lang === 'bn' ? opt.bn : opt.en}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.sectionLabel}>
            {lang === 'bn'
              ? 'অথবা নিজের মতো তারিখ ও সময় লিখুন'
              : 'Or enter custom date & time'}
          </Text>
          <View style={styles.customRow}>
            <TextInput
              value={customDateInput}
              onChangeText={setCustomDateInput}
              placeholder="YYYY-MM-DD"
              placeholderTextColor="#94A3B8"
              style={[styles.customInput, { borderColor }]}
            />
            <TextInput
              value={customTimeInput}
              onChangeText={setCustomTimeInput}
              placeholder={lang === 'bn' ? 'যেমন: বিকাল ৪:৩০' : 'e.g. 4:30 PM'}
              placeholderTextColor="#94A3B8"
              style={[styles.customInput, { borderColor }]}
            />
            <TouchableOpacity
              activeOpacity={0.85}
              style={[styles.applyBtn, { backgroundColor: accentColor }]}
              onPress={handleApplyCustom}
            >
              <Text style={styles.applyBtnText}>
                {lang === 'bn' ? 'সেট' : 'Set'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    gap: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summaryCol: {
    flex: 1,
    gap: 2,
  },
  kicker: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
  },
  selectedText: {
    fontSize: 14,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 11.5,
    fontWeight: '600',
    color: '#64748B',
  },
  changePill: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  changePillText: {
    fontSize: 11.5,
    fontWeight: '800',
  },
  pickerBody: {
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingTop: 10,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 8,
  },
  timeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  customRow: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  customInput: {
    flex: 1,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 10,
    fontSize: 12,
    fontWeight: '600',
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  applyBtn: {
    height: 38,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
  },
});
