import React, { useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { CheckCircle2, Star } from 'lucide-react-native';
import { Language, OrderReview } from '../types';

type RatingReviewCardProps = {
  lang: Language;
  title: string;
  subtitle?: string;
  accentColor: string;
  softColor: string;
  borderColor: string;
  reviews?: OrderReview[];
  onSubmit: (rating: number, comment: string) => Promise<void> | void;
};

export function RatingReviewCard({
  lang,
  title,
  subtitle,
  accentColor,
  softColor,
  borderColor,
  reviews = [],
  onSubmit,
}: RatingReviewCardProps) {
  const [stars, setStars] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const avgRating =
    reviews.length > 0
      ? (
          reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
        ).toFixed(1)
      : null;

  const handlePressSubmit = async () => {
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      await onSubmit(stars, comment);
      setSubmitted(true);
      setComment('');
    } catch {
      setErrorMsg(
        lang === 'bn'
          ? 'রিভিউ সংরক্ষণ করা যায়নি, আবার চেষ্টা করুন।'
          : 'Could not save review. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={[styles.card, { borderColor }]}>
      <View style={styles.headerRow}>
        <View style={styles.headerTextCol}>
          <Text style={[styles.title, { color: accentColor }]}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
        {avgRating ? (
          <View style={[styles.avgPill, { backgroundColor: softColor }]}>
            <Star color={accentColor} fill={accentColor} size={13} />
            <Text style={[styles.avgText, { color: accentColor }]}>
              {avgRating} ({reviews.length})
            </Text>
          </View>
        ) : null}
      </View>

      {submitted ? (
        <View style={[styles.doneBox, { backgroundColor: softColor }]}>
          <CheckCircle2 color={accentColor} size={18} strokeWidth={2.3} />
          <Text style={[styles.doneText, { color: accentColor }]}>
            {lang === 'bn'
              ? 'ধন্যবাদ! আপনার রেটিং ও রিভিউ সংরক্ষিত হয়েছে।'
              : 'Thank you! Your rating & review has been saved.'}
          </Text>
        </View>
      ) : (
        <>
          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((value) => (
              <TouchableOpacity
                key={value}
                activeOpacity={0.75}
                onPress={() => setStars(value)}
              >
                <Star
                  color={accentColor}
                  fill={value <= stars ? accentColor : 'transparent'}
                  size={28}
                  strokeWidth={2}
                />
              </TouchableOpacity>
            ))}
          </View>

          <TextInput
            value={comment}
            onChangeText={setComment}
            placeholder={
              lang === 'bn'
                ? 'মতামত লিখুন (ঐচ্ছিক)'
                : 'Write a short review (optional)'
            }
            placeholderTextColor="#94A3B8"
            style={[styles.input, { borderColor }]}
          />

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}

          <TouchableOpacity
            activeOpacity={0.86}
            style={[styles.submitBtn, { backgroundColor: accentColor }]}
            disabled={submitting}
            onPress={() => void handlePressSubmit()}
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={styles.submitText}>
                {lang === 'bn' ? 'রেটিং ও মতামত জমা দিন' : 'Submit Rating & Review'}
              </Text>
            )}
          </TouchableOpacity>
        </>
      )}

      {reviews.length > 0 ? (
        <View style={styles.reviewsList}>
          <Text style={styles.recentLabel}>
            {lang === 'bn' ? 'সাম্প্রতিক রিভিউ' : 'Recent reviews'}
          </Text>
          {reviews.slice(0, 3).map((rev) => (
            <View
              key={rev.id}
              style={[styles.reviewItem, { backgroundColor: softColor }]}
            >
              <View style={styles.reviewTop}>
                <Text style={[styles.reviewerName, { color: accentColor }]}>
                  {rev.reviewerName}
                </Text>
                <View style={styles.miniStars}>
                  <Star color={accentColor} fill={accentColor} size={12} />
                  <Text style={[styles.miniScore, { color: accentColor }]}>
                    {rev.rating}.0
                  </Text>
                </View>
              </View>
              {rev.comment ? (
                <Text style={styles.reviewComment}>{rev.comment}</Text>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    gap: 12,
    borderWidth: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  headerTextCol: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 15,
    fontWeight: '800',
  },
  subtitle: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  avgPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  avgText: {
    fontSize: 12,
    fontWeight: '800',
  },
  starsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 42,
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
  },
  errorText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#B91C1C',
  },
  submitBtn: {
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  doneBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
  },
  doneText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '700',
  },
  reviewsList: {
    gap: 8,
    marginTop: 4,
  },
  recentLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
  },
  reviewItem: {
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  reviewTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  reviewerName: {
    fontSize: 12,
    fontWeight: '800',
  },
  miniStars: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  miniScore: {
    fontSize: 12,
    fontWeight: '800',
  },
  reviewComment: {
    fontSize: 12,
    fontWeight: '600',
    color: '#334155',
    lineHeight: 17,
  },
});
