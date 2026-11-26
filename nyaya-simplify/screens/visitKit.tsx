// ---------------------------------------------------------------------------
// R8 / Phase 6 — "Visit-Day Kit".
//
// Not a checklist. One page that answers the only three questions left once
// the paperwork is done: WHERE do I go, WHO must come, WHAT do I carry. The
// user should be able to leave home once, sign, and be finished.
//
// Nothing is entered here. Every "ready" tick is read from the Phase-3
// (Prepare Documents) and Phase-4 (Register & Verify) trackers, and the
// destination is derived from the agreement term (Registration Act, 1908,
// s.17: 12 months or more must be registered). Items with no tracker behind
// them are shown as plain reminders, never as fake ticks.
// ---------------------------------------------------------------------------
import { useMemo } from 'react';
import { Linking, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { PressableScale } from '@/components/PressableScale';
import { BorderRadius, Colors, FontSize, Shadows, Spacing } from '@/constants/theme';
import { mapsSearchUrl } from '@/constants/officeDirectory';
import { MANDATORY_REGISTRATION_MONTHS } from '@/constants/registerRules';
import { useAppContext } from '@/contexts/AppContext';
import { formatDate } from '@/services/historyStore';
import { estimateGujaratStampDuty, groupRupees } from '@/utils/stampDuty';

type IconName = keyof typeof Ionicons.glyphMap;

/** Where the signing happens, decided by the term. */
type Destination = 'sro' | 'notary' | 'unknown';

interface KitItem {
  label: string;
  detail: string;
  /** Tracker ids (Phase 3/4) that must all be ticked for this to count as ready. */
  readyIds?: string[];
  /** Screen that fixes it when it is not ready yet. */
  fixRoute?: '/documents' | '/register';
}

interface KitSection {
  title: string;
  icon: IconName;
  items: KitItem[];
}

function buildKit(dest: Destination): KitSection[] {
  const registering = dest === 'sro';
  return [
    {
      title: 'The agreement',
      icon: 'document-text-outline',
      items: [
        {
          label: 'Final agreement — 2 printed sets',
          detail:
            'One set for you, one for the owner. Do not sign it at home if you are signing in front of the notary or Sub-Registrar.',
        },
        {
          label: 'E-stamp certificate — original print + PDF on your phone',
          detail: 'The certificate, not just the payment receipt.',
          readyIds: ['stamp_bought', 'stamp_certificate'],
          fixRoute: '/documents',
        },
        ...(registering
          ? [
              {
                label: 'Sub-Registrar appointment slip',
                detail: 'Printed or as a screenshot. Reach 15 minutes before your slot.',
                readyIds: ['sro_slot'],
                fixRoute: '/register' as const,
              },
            ]
          : []),
      ],
    },
    {
      title: 'Identity — tenant and owner',
      icon: 'id-card-outline',
      items: [
        {
          label: 'Original Aadhaar and PAN of both parties',
          detail: 'Originals are shown for checking and handed back.',
          readyIds: ['id_tenant', 'id_owner'],
          fixRoute: '/documents',
        },
        {
          label: '2 self-attested photocopies of each ID',
          detail: 'One set goes with the agreement, the second set is for the police station.',
          readyIds: ['id_second_set'],
          fixRoute: '/documents',
        },
        {
          label: 'Passport-size photos — 4 each',
          detail: '2 for the agreement and 2 for police verification.',
        },
      ],
    },
    {
      title: "Owner's papers",
      icon: 'home-outline',
      items: [
        {
          label: 'Ownership proof — copy',
          detail: 'Sale deed, latest property-tax receipt or allotment letter.',
          readyIds: ['own_proof'],
          fixRoute: '/documents',
        },
        {
          label: 'Power of attorney (only if someone else signs for the owner)',
          detail: 'It must cover renting out the property.',
        },
      ],
    },
    {
      title: 'Police verification',
      icon: 'shield-outline',
      items: [
        {
          label: 'Tenant verification form, filled in',
          detail: 'If you already applied online, carry the acknowledgement instead.',
          readyIds: ['pol_form'],
          fixRoute: '/register',
        },
        {
          label: 'ID copy + 2 photos for the form',
          detail: 'The station usually keeps one set and stamps the other.',
          readyIds: ['pol_docs'],
          fixRoute: '/register',
        },
      ],
    },
    {
      title: 'Small things people forget',
      icon: 'bag-handle-outline',
      items: [
        {
          label: 'Blue pen (two of them)',
          detail: 'Write “Read and understood” above every signature.',
        },
        {
          label: registering ? 'Money for the registration fee' : 'Cash + UPI for the notary fee',
          detail: 'Plus a little extra for photocopies on the spot.',
        },
        {
          label: 'A file folder and a charged phone',
          detail: 'Keeps the originals flat; the phone holds your e-stamp PDF and Maps.',
        },
      ],
    },
  ];
}

const ON_THE_DAY: string[] = [
  'Go together — tenant, owner and both witnesses.',
  'Show originals, hand over the photocopies.',
  'Both parties sign every page in front of the official; witnesses sign too.',
  'Pay the fee and keep the receipt.',
  'Do not leave without your notarised / registered copy.',
  'Drop the verification form at the police station (or do it the same week).',
  'At home: scan everything and back it up.',
];

export default function VisitKitScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { docTracker, currentDocument, journeyAgreement } = useAppContext();

  // Use the analysis only if it is the agreement this journey is tracking.
  const doc =
    currentDocument && (!journeyAgreement || currentDocument.id === journeyAgreement.id)
      ? currentDocument
      : null;
  const rent = doc?.extractedInfo?.rentAmount ?? 0;
  const term = doc?.extractedInfo?.duration ?? 0;
  const dest: Destination =
    term <= 0 ? 'unknown' : term >= MANDATORY_REGISTRATION_MONTHS ? 'sro' : 'notary';

  const duty =
    rent > 0 && term > 0
      ? estimateGujaratStampDuty({ propertyKind: 'residential', monthlyRent: rent, termMonths: term })
          .totalDuty
      : null;

  const kit = useMemo(() => buildKit(dest), [dest]);
  const isReady = (item: KitItem) =>
    !!item.readyIds && item.readyIds.every((id) => docTracker[id]);

  const tracked = kit.flatMap((s) => s.items).filter((i) => i.readyIds);
  const readyCount = tracked.filter(isReady).length;
  const missing = tracked.filter((i) => !isReady(i));
  const allReady = missing.length === 0;

  const where: { title: string; body: string; query: string; icon: IconName } =
    dest === 'sro'
      ? {
          title: 'Sub-Registrar office',
          body: `Your term is ${term} months, so the agreement must be registered (12 months or more). A notary stamp is not enough.`,
          query: 'sub registrar office near me',
          icon: 'business',
        }
      : dest === 'notary'
        ? {
            title: 'Notary',
            body: `Your term is ${term} months, so registration is optional. A notary is the quick, same-day route. Notaries usually sit near the district court.`,
            query: 'notary near me',
            icon: 'ribbon',
          }
        : {
            title: 'Notary or Sub-Registrar',
            body: 'We could not read the term from your agreement. 12 months or more → Sub-Registrar office. Under 12 months → a notary is enough. Check it in Register & Verify.',
            query: 'notary near me',
            icon: 'help-circle',
          };

  const openMaps = (q: string) => Linking.openURL(mapsSearchUrl(q)).catch(() => {});

  const shareKit = () => {
    const lines = [
      `Visit-day kit${journeyAgreement ? ` — ${journeyAgreement.title}` : ''}`,
      `Go to: ${where.title}`,
      'Who comes: tenant, owner (or POA holder), 2 witnesses',
      ...(duty !== null ? [`Stamp duty (estimate): ₹${groupRupees(duty)}`] : []),
      '',
      ...kit.flatMap((s) => [`${s.title}:`, ...s.items.map((i) => `  • ${i.label}`)]),
      '',
      'Sent from NyayaSimplify',
    ];
    Share.share({ message: lines.join('\n') }).catch(() => {});
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* ---- Header ---- */}
      <View style={styles.header}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel="Go back"
        >
          <Ionicons name="arrow-back" size={24} color={Colors.text} />
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.headerTitle}>Visit-Day Kit</Text>
          <Text style={styles.headerSubtitle}>Phase 6 — one trip, sign, done</Text>
        </View>
        <Pressable
          onPress={shareKit}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel="Share this kit"
        >
          <Ionicons name="share-social-outline" size={22} color={Colors.primary} />
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ---- Readiness banner ---- */}
        <View style={[styles.banner, allReady ? styles.bannerReady : styles.bannerPending]}>
          <Ionicons
            name={allReady ? 'checkmark-circle' : 'time-outline'}
            size={28}
            color={allReady ? Colors.safe : Colors.caution}
          />
          <View style={styles.bannerText}>
            <Text style={styles.bannerTitle}>
              {allReady ? 'You’re ready to go' : `${readyCount} of ${tracked.length} ready`}
            </Text>
            <Text style={styles.bannerBody}>
              {allReady
                ? 'Everything you tracked is in place. Pack the bag below, go once, sign, done.'
                : 'A few things are still open. Finish them first so you only make one trip.'}
            </Text>
          </View>
        </View>

        {!allReady && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Before you leave</Text>
            {missing.map((item) => (
              <PressableScale
                key={item.label}
                scaleTo={0.98}
                style={styles.missingRow}
                onPress={() => item.fixRoute && router.push(item.fixRoute)}
                accessibilityRole="button"
                accessibilityLabel={`${item.label}. Open to finish.`}
              >
                <Ionicons name="ellipse-outline" size={16} color={Colors.caution} />
                <Text style={styles.missingText}>{item.label}</Text>
                <Ionicons name="chevron-forward" size={16} color={Colors.textLight} />
              </PressableScale>
            ))}
          </View>
        )}

        {/* ---- Agreement summary ---- */}
        {journeyAgreement && (
          <View style={styles.card}>
            <Text style={styles.sectionLabel}>Your agreement</Text>
            <Text style={styles.agreementTitle} numberOfLines={2}>
              {journeyAgreement.title}
            </Text>
            <Text style={styles.agreementMeta}>
              Scanned {formatDate(journeyAgreement.scanDate)}
            </Text>
            <View style={styles.factRow}>
              <Fact label="Rent" value={rent > 0 ? `₹${groupRupees(rent)}/mo` : '—'} />
              <Fact label="Term" value={term > 0 ? `${term} months` : '—'} />
              <Fact label="Stamp duty*" value={duty !== null ? `₹${groupRupees(duty)}` : '—'} />
            </View>
            {duty !== null && (
              <Text style={styles.footnote}>
                *Estimate for a residential lease in Gujarat. Exact figure in Prepare Documents.
              </Text>
            )}
          </View>
        )}

        {/* ---- Where to go ---- */}
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Where to go</Text>
          <View style={styles.whereRow}>
            <View style={styles.whereIcon}>
              <Ionicons name={where.icon} size={22} color={Colors.primary} />
            </View>
            <View style={styles.flex}>
              <Text style={styles.whereTitle}>{where.title}</Text>
              <Text style={styles.whereBody}>{where.body}</Text>
            </View>
          </View>
          <View style={styles.buttonRow}>
            <PressableScale
              wrapperStyle={styles.flex}
              style={[styles.button, styles.buttonPrimary]}
              onPress={() => openMaps(where.query)}
              accessibilityRole="button"
              accessibilityLabel={`Find ${where.title} on Google Maps`}
            >
              <Ionicons name="navigate" size={15} color="#FFFFFF" />
              <Text style={styles.buttonPrimaryText}>Find nearby</Text>
            </PressableScale>
            <PressableScale
              wrapperStyle={styles.flex}
              style={[styles.button, styles.buttonSecondary]}
              onPress={() => openMaps('police station near me')}
              accessibilityRole="button"
              accessibilityLabel="Find a police station on Google Maps"
            >
              <Ionicons name="shield-outline" size={15} color={Colors.primary} />
              <Text style={styles.buttonSecondaryText}>Police station</Text>
            </PressableScale>
          </View>
        </View>

        {/* ---- Who must come ---- */}
        <View style={styles.card}>
          <Text style={styles.sectionLabel}>Who must come</Text>
          <View style={styles.peopleRow}>
            <Person icon="person" label="Tenant" />
            <Person icon="key" label="Owner" note="or POA holder" />
            <Person icon="people" label="2 witnesses" note="with ID" />
          </View>
        </View>

        {/* ---- What to carry ---- */}
        <Text style={styles.bigTitle}>What to carry</Text>
        {kit.map((section) => (
          <View key={section.title} style={styles.card}>
            <View style={styles.sectionHead}>
              <Ionicons name={section.icon} size={18} color={Colors.primary} />
              <Text style={styles.sectionTitle}>{section.title}</Text>
            </View>
            {section.items.map((item) => {
              const tracked = !!item.readyIds;
              const ready = isReady(item);
              return (
                <View key={item.label} style={styles.itemRow}>
                  <Ionicons
                    name={!tracked ? 'remove' : ready ? 'checkmark-circle' : 'alert-circle-outline'}
                    size={18}
                    color={!tracked ? Colors.textLight : ready ? Colors.safe : Colors.caution}
                    style={styles.itemIcon}
                  />
                  <View style={styles.flex}>
                    <Text style={styles.itemLabel}>{item.label}</Text>
                    <Text style={styles.itemDetail}>{item.detail}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        ))}

        {/* ---- On the day ---- */}
        <Text style={styles.bigTitle}>On the day</Text>
        <View style={styles.card}>
          {ON_THE_DAY.map((line, i) => (
            <View key={line} style={styles.dayRow}>
              <Text style={styles.dayNo}>{i + 1}</Text>
              <Text style={styles.dayText}>{line}</Text>
            </View>
          ))}
        </View>

        <View style={styles.legend}>
          <Ionicons name="checkmark-circle" size={13} color={Colors.safe} />
          <Text style={styles.legendText}>ticked in your trackers</Text>
          <Ionicons name="alert-circle-outline" size={13} color={Colors.caution} />
          <Text style={styles.legendText}>not yet</Text>
          <Ionicons name="remove" size={13} color={Colors.textLight} />
          <Text style={styles.legendText}>just remember</Text>
        </View>

        <PressableScale
          style={[styles.button, styles.buttonPrimary, styles.shareButton]}
          onPress={shareKit}
          accessibilityRole="button"
          accessibilityLabel="Share this kit with the owner"
        >
          <Ionicons name="share-social" size={16} color="#FFFFFF" />
          <Text style={styles.buttonPrimaryText}>Share the kit with the owner</Text>
        </PressableScale>

        <Text style={styles.disclaimer}>
          Requirements differ slightly between offices. If in doubt, call the office or notary
          the day before. This is guidance, not legal advice.
        </Text>
      </ScrollView>
    </View>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.fact}>
      <Text style={styles.factLabel}>{label}</Text>
      <Text style={styles.factValue}>{value}</Text>
    </View>
  );
}

function Person({ icon, label, note }: { icon: IconName; label: string; note?: string }) {
  return (
    <View style={styles.person}>
      <View style={styles.personIcon}>
        <Ionicons name={icon} size={20} color={Colors.primary} />
      </View>
      <Text style={styles.personLabel}>{label}</Text>
      {note ? <Text style={styles.personNote}>{note}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  iconButton: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerText: { flex: 1, alignItems: 'center', paddingHorizontal: Spacing.sm },
  headerTitle: { fontSize: FontSize.md, fontWeight: '700', color: Colors.text },
  headerSubtitle: { fontSize: FontSize.xs, color: Colors.textSecondary, marginTop: 2 },

  scroll: { flex: 1 },
  scrollContent: { padding: Spacing.md, paddingTop: Spacing.sm, paddingBottom: Spacing.xxl },

  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    marginBottom: Spacing.md,
  },
  bannerReady: { backgroundColor: Colors.safeBackground },
  bannerPending: { backgroundColor: Colors.cautionBackground },
  bannerText: { flex: 1 },
  bannerTitle: { fontSize: FontSize.md, fontWeight: '800', color: Colors.text },
  bannerBody: { fontSize: FontSize.sm, color: Colors.textSecondary, marginTop: 2, lineHeight: 19 },

  card: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    ...Shadows.card,
  },
  cardTitle: { fontSize: FontSize.md, fontWeight: '700', color: Colors.text, marginBottom: 4 },
  sectionLabel: {
    fontSize: FontSize.xs,
    fontWeight: '800',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: Colors.textSecondary,
    marginBottom: Spacing.sm,
  },

  missingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  missingText: { flex: 1, fontSize: FontSize.sm, color: Colors.text },

  agreementTitle: { fontSize: FontSize.lg, fontWeight: '700', color: Colors.text },
  agreementMeta: { fontSize: FontSize.xs, color: Colors.textSecondary, marginTop: 2 },
  factRow: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.md },
  fact: {
    flex: 1,
    backgroundColor: Colors.primarySoft,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm,
  },
  factLabel: { fontSize: 11, fontWeight: '700', color: Colors.textSecondary },
  factValue: {
    fontSize: FontSize.sm,
    fontWeight: '800',
    color: Colors.primaryDark,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  footnote: { fontSize: 11, color: Colors.textSecondary, marginTop: Spacing.sm },

  whereRow: { flexDirection: 'row', gap: Spacing.md, alignItems: 'flex-start' },
  whereIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  whereTitle: { fontSize: FontSize.md, fontWeight: '700', color: Colors.text },
  whereBody: { fontSize: FontSize.sm, color: Colors.textSecondary, marginTop: 2, lineHeight: 19 },
  buttonRow: { flexDirection: 'row', gap: Spacing.sm, marginTop: Spacing.md },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: Spacing.sm + 2,
    paddingHorizontal: Spacing.sm,
    borderRadius: BorderRadius.md,
  },
  buttonPrimary: { backgroundColor: Colors.primary },
  buttonPrimaryText: { fontSize: FontSize.sm, fontWeight: '700', color: '#FFFFFF' },
  buttonSecondary: { backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.primary },
  buttonSecondaryText: { fontSize: FontSize.sm, fontWeight: '700', color: Colors.primary },

  peopleRow: { flexDirection: 'row', gap: Spacing.sm },
  person: { flex: 1, alignItems: 'center' },
  personIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  personLabel: { fontSize: FontSize.sm, fontWeight: '700', color: Colors.text, textAlign: 'center' },
  personNote: { fontSize: 11, color: Colors.textSecondary, textAlign: 'center' },

  bigTitle: {
    fontSize: FontSize.lg,
    fontWeight: '700',
    color: Colors.text,
    marginTop: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  sectionHead: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, marginBottom: 4 },
  sectionTitle: { fontSize: FontSize.md, fontWeight: '700', color: Colors.text },
  itemRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  itemIcon: { marginTop: 1 },
  itemLabel: { fontSize: FontSize.sm, fontWeight: '600', color: Colors.text, lineHeight: 20 },
  itemDetail: { fontSize: FontSize.xs, color: Colors.textSecondary, lineHeight: 16, marginTop: 2 },

  dayRow: { flexDirection: 'row', gap: Spacing.sm, paddingVertical: 6 },
  dayNo: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.primary,
    color: '#FFFFFF',
    fontSize: FontSize.xs,
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 22,
    overflow: 'hidden',
  },
  dayText: { flex: 1, fontSize: FontSize.sm, color: Colors.text, lineHeight: 20 },

  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 4,
    marginBottom: Spacing.md,
  },
  legendText: { fontSize: 11, color: Colors.textSecondary, marginRight: Spacing.sm },
  shareButton: { marginBottom: Spacing.md },
  disclaimer: { fontSize: FontSize.xs, color: Colors.textSecondary, lineHeight: 17, textAlign: 'center' },
});
