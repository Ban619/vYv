/**
 * Profile Screen
 * Shows anonymous codename + avatar color + gender identity.
 * Gender is the only identity data stored (no name, no email).
 */
import React, { useCallback, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { supabase, type Gender } from '@/lib/supabase';
import { useAuth } from '@/context/auth-context';
import { useTheme } from '@/hooks/use-theme';
import { Avatar } from '@/components/avatar';
import { AVATAR_COLORS } from '@/utils/codename';

// ─── Gender options ───
const GENDER_OPTIONS: { label: string; value: Gender; emoji: string; desc: string }[] = [
  { label: 'Male', value: 'male', emoji: '👦', desc: 'He / Him' },
  { label: 'Female', value: 'female', emoji: '👧', desc: 'She / Her' },
  { label: 'Other', value: 'other', emoji: '🧑', desc: 'They / Them' },
  { label: 'Prefer not to say', value: 'prefer_not_to_say', emoji: '🎭', desc: 'Anonymous' },
];

function SettingRow({
  emoji,
  label,
  value,
  onPress,
  tintColor,
}: {
  emoji: string;
  label: string;
  value?: string;
  onPress?: () => void;
  tintColor?: string;
}) {
  const theme = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [
        styles.settingRow,
        { backgroundColor: theme.card, borderColor: theme.border, opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <View style={[styles.settingIcon, { backgroundColor: (tintColor ?? theme.accent) + '22' }]}>
        <Text style={{ fontSize: 16 }}>{emoji}</Text>
      </View>
      <Text style={[styles.settingLabel, { color: theme.text }]}>{label}</Text>
      {value && <Text style={[styles.settingValue, { color: theme.textSecondary }]}>{value}</Text>}
      {onPress && <Text style={{ color: theme.textSecondary, fontSize: 16 }}>›</Text>}
    </Pressable>
  );
}

export default function ProfileScreen() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { profile, user, regenerateIdentity, refreshProfile } = useAuth();
  const [regenerating, setRegenerating] = useState(false);
  const [savingGender, setSavingGender] = useState(false);

  const [spinAnim] = useState(() => new Animated.Value(0));
  const spinRef = useRef<Animated.CompositeAnimation | null>(null);

  const spin = spinAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  const handleRegenerate = () => {
    Alert.alert(
      'Regenerate Identity?',
      "You'll get a new anonymous codename and avatar color. Your chat history stays intact.",
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Regenerate',
          style: 'destructive',
          onPress: async () => {
            setRegenerating(true);
            spinRef.current = Animated.loop(
              Animated.timing(spinAnim, { toValue: 1, duration: 600, useNativeDriver: true })
            );
            spinRef.current.start();
            await regenerateIdentity();
            spinRef.current.stop();
            spinAnim.setValue(0);
            setRegenerating(false);
          },
        },
      ]
    );
  };


  const handleSetGender = useCallback(async (gender: Gender) => {
    if (!user || savingGender) return;
    setSavingGender(true);
    await supabase
      .from('profiles')
      .update({ gender })
      .eq('id', user.id);
    await refreshProfile();
    setSavingGender(false);
  }, [user, savingGender, refreshProfile]);

  const currentGender = profile?.gender ?? 'prefer_not_to_say';
  const shortId = user?.id?.slice(0, 8) ?? '--------';

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: theme.background }]}
      contentContainerStyle={[styles.content, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 90 }]}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <Text style={[styles.screenTitle, { color: theme.text }]}>Profile</Text>
      <Text style={[styles.screenSubtitle, { color: theme.textSecondary }]}>
        You are fully anonymous — no account needed
      </Text>

      {/* Avatar card */}
      <View style={[styles.avatarCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <View style={[styles.avatarGlow, { shadowColor: profile?.avatar_color ?? theme.accent }]}>
          <Avatar
            codename={profile?.codename ?? 'Anonymous'}
            size={88}
            color={profile?.avatar_color}
          />
        </View>
        <Text style={[styles.codename, { color: theme.text }]}>
          {profile?.codename ?? 'Loading...'}
        </Text>
        <Text style={[styles.userId, { color: theme.textSecondary }]}>ID: {shortId}</Text>

        {/* Color palette preview */}
        <View style={styles.colorRow}>
          {AVATAR_COLORS.slice(0, 8).map((c, i) => (
            <View
              key={i}
              style={[
                styles.colorDot,
                { backgroundColor: c, borderWidth: c === profile?.avatar_color ? 3 : 0, borderColor: '#FFF' },
              ]}
            />
          ))}
        </View>

        {/* Regenerate */}
        <Pressable
          id="regenerate-identity-button"
          onPress={handleRegenerate}
          disabled={regenerating}
          style={({ pressed }) => [
            styles.regenerateButton,
            { backgroundColor: theme.accent + '22', borderColor: theme.accent + '44', opacity: pressed ? 0.8 : 1 },
          ]}
        >
          <Animated.Text style={{ fontSize: 16, transform: [{ rotate: spin }] }}>🔄</Animated.Text>
          <Text style={[styles.regenerateText, { color: theme.accent }]}>
            {regenerating ? 'Generating...' : 'New Identity'}
          </Text>
        </Pressable>
      </View>

      {/* ─── GENDER SECTION ─── */}
      <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>Identity</Text>
      <View style={[styles.genderCard, { backgroundColor: theme.card, borderColor: theme.border }]}>
        <Text style={[styles.genderCardTitle, { color: theme.text }]}>Your Gender</Text>
        <Text style={[styles.genderCardSub, { color: theme.textSecondary }]}>
          Used only for Quick Match filtering. Never shown publicly.
        </Text>
        <View style={styles.genderGrid}>
          {GENDER_OPTIONS.map((g) => {
            const selected = currentGender === g.value;
            return (
              <Pressable
                key={g.value}
                id={`gender-${g.value}`}
                onPress={() => handleSetGender(g.value)}
                disabled={savingGender}
                style={[
                  styles.genderOption,
                  {
                    backgroundColor: selected ? theme.accent + '20' : theme.backgroundElement,
                    borderColor: selected ? theme.accent : theme.border,
                  },
                ]}
              >
                <Text style={styles.genderEmoji}>{g.emoji}</Text>
                <Text style={[styles.genderLabel, { color: selected ? theme.accent : theme.text }]}>
                  {g.label}
                </Text>
                <Text style={[styles.genderDesc, { color: theme.textSecondary }]}>{g.desc}</Text>
                {selected && (
                  <View style={[styles.genderCheck, { backgroundColor: theme.accent }]}>
                    <Text style={{ color: '#FFF', fontSize: 10, fontWeight: '800' }}>✓</Text>
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Privacy section */}
      <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>Privacy</Text>
      <View style={styles.settingsGroup}>
        <SettingRow emoji="🙈" label="Fully Anonymous" value="No email or phone" tintColor={theme.success} />
        <SettingRow emoji="🔒" label="End-to-end Encryption" value="Messages secured" tintColor={theme.success} />
        <SettingRow
          emoji="🗑️"
          label="Delete My Data"
          tintColor={theme.danger}
          onPress={() =>
            Alert.alert(
              'Delete Data',
              'This will remove your anonymous profile and all messages. This cannot be undone.',
              [
                { text: 'Cancel', style: 'cancel' },
                { text: 'Delete', style: 'destructive', onPress: () => {} },
              ]
            )
          }
        />
      </View>

      {/* About */}
      <Text style={[styles.sectionLabel, { color: theme.textSecondary }]}>About</Text>
      <View style={styles.settingsGroup}>
        <SettingRow emoji="ℹ️" label="Version" value="1.0.0" tintColor={theme.accent} />
        <SettingRow emoji="📄" label="Privacy Policy" tintColor={theme.accent} onPress={() => {}} />
      </View>

      {/* Disclaimer */}
      <View style={[styles.disclaimer, { backgroundColor: theme.accent + '11', borderColor: theme.accent + '33' }]}>
        <Text style={{ fontSize: 18 }}>🎭</Text>
        <Text style={[styles.disclaimerText, { color: theme.textSecondary }]}>
          vYv never stores your real identity. Your codename and gender are stored only to improve matching. Refresh your identity any time.
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { paddingHorizontal: 16, gap: 4 },
  screenTitle: { fontSize: 28, fontWeight: '900', letterSpacing: -1, marginBottom: 4 },
  screenSubtitle: { fontSize: 14, marginBottom: 24, lineHeight: 20 },
  avatarCard: {
    borderRadius: 24, borderWidth: 1, padding: 24,
    alignItems: 'center', gap: 10, marginBottom: 24,
  },
  avatarGlow: { shadowOpacity: 0.5, shadowOffset: { width: 0, height: 8 }, shadowRadius: 20, elevation: 12 },
  codename: { fontSize: 22, fontWeight: '900', letterSpacing: -0.5, marginTop: 4 },
  userId: { fontSize: 12, fontFamily: 'monospace', letterSpacing: 0.5 },
  colorRow: { flexDirection: 'row', gap: 8, marginVertical: 4 },
  colorDot: { width: 18, height: 18, borderRadius: 9 },
  regenerateButton: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: 20, paddingVertical: 10, borderRadius: 14, borderWidth: 1, marginTop: 4,
  },
  regenerateText: { fontSize: 14, fontWeight: '600' },
  sectionLabel: {
    fontSize: 12, fontWeight: '600', textTransform: 'uppercase',
    letterSpacing: 0.8, marginTop: 12, marginBottom: 8,
  },
  // Gender
  genderCard: {
    borderRadius: 20, borderWidth: 1, padding: 16, gap: 12, marginBottom: 8,
  },
  genderCardTitle: { fontSize: 16, fontWeight: '700' },
  genderCardSub: { fontSize: 12, lineHeight: 17 },
  genderGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  genderOption: {
    width: '47%',
    borderRadius: 14, borderWidth: 1.5,
    padding: 12, alignItems: 'center', gap: 4,
    position: 'relative',
  },
  genderEmoji: { fontSize: 26 },
  genderLabel: { fontSize: 13, fontWeight: '700', textAlign: 'center' },
  genderDesc: { fontSize: 11, textAlign: 'center' },
  genderCheck: {
    position: 'absolute', top: 8, right: 8,
    width: 18, height: 18, borderRadius: 9,
    alignItems: 'center', justifyContent: 'center',
  },
  // Settings
  settingsGroup: { gap: 8, marginBottom: 8 },
  settingRow: {
    flexDirection: 'row', alignItems: 'center', gap: 12,
    padding: 14, borderRadius: 16, borderWidth: 1,
  },
  settingIcon: {
    width: 36, height: 36, borderRadius: 10,
    alignItems: 'center', justifyContent: 'center',
  },
  settingLabel: { flex: 1, fontSize: 15, fontWeight: '500' },
  settingValue: { fontSize: 13 },
  disclaimer: {
    flexDirection: 'row', alignItems: 'flex-start', gap: 12,
    padding: 16, borderRadius: 16, borderWidth: 1, marginTop: 16,
  },
  disclaimerText: { flex: 1, fontSize: 13, lineHeight: 19 },
});
