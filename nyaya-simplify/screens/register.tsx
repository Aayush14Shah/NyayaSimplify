// ---------------------------------------------------------------------------
// R8 / Phase 4 — "Register & Verify" screen.
//
// Four real-world offline acts the app cannot perform for you:
//   1. Decide: notarise or register        3. Police tenant verification
//   2. Register at the Sub-Registrar       4. Store the receipts
//
// What the app CAN do honestly:
//   • Answer "do I even need to register?" from the agreement term (s.17,
//     Registration Act, 1908) — that is a rule, not a guess.
//   • Track the paperwork you actually complete, rolling up into the global
//     journey checklist.
//   • Hand off office lookups to Google Maps, because no official notary /
//     SRO / police-station API exists. No invented addresses.
//   • "Find a notary near me": Google Maps search centred on the user (live
//     listings) + an OpenStreetMap list of the courts / registrar offices where
//     notaries practise, labelled as such — individual notaries are rarely on OSM.
// ---------------------------------------------------------------------------
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';

import { JourneyProgressBar } from '@/components/JourneyProgressBar';
import { PressableScale } from '@/components/PressableScale';
import {
  BorderRadius,
  Colors,
  FontSize,
  Shadows,
  Spacing,
} from '@/constants/theme';
import {
  GUJARAT_DISTRICTS,
  OFFICIAL_PORTALS,
  OFFICE_KINDS,
  OSM_ATTRIBUTION,
  SNAPSHOT_DATE,
  inSnapshotArea,
  STEP_PORTAL_ACTIONS,
  fetchNearbyPoliceStations,
  fetchNotaryHubs,
  mapsCoordUrl,
  mapsSearchNearUrl,
  mapsSearchUrl,
  officeQuery,
  type NearbyPlace,
  type NotaryHubKind,
} from '@/constants/officeDirectory';
import {
  MANDATORY_REGISTRATION_MONTHS,
  REGISTER_ITEMS,
  REGISTER_STEP_IDS,
  registrationVerdict,
} from '@/constants/registerRules';
import { useAppContext } from '@/contexts/AppContext';
import { useTranslation } from '@/i18n';

const HUB_LABEL: Record<NotaryHubKind, string> = {
  notary: 'Notary',
  court: 'Court complex — notaries usually nearby',
  office: 'Govt. office — notaries often nearby',
};

const HUB_ICON: Record<NotaryHubKind, 'ribbon-outline' | 'business-outline' | 'library-outline'> = {
  notary: 'ribbon-outline',
  court: 'library-outline',
  office: 'business-outline',
};

const NOTARY_TIPS = [
  'The final agreement printed on stamp paper / e-stamp of the right value — pay stamp duty first.',
  'Landlord and tenant both present, each with original photo ID (Aadhaar / PAN) plus a photocopy.',
  'Witnesses with their ID, if your agreement has witness lines.',
  'Do not pre-sign: sign every page in front of the notary.',
  'Check the notary’s seal, signature and register serial number on the document, and take a fee receipt.',
  'Notarising does not replace registration — a lease of 12 months or more must still be registered.',
];

export default function RegisterScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const {
    journeyChecklist,
    completeJourneyStep,
    docTracker,
    toggleDocItem,
    currentDocument,
  } = useAppContext();

  // ---- Term drives whether registration is even required -------------------
  const [termText, setTermText] = useState('');
  const prefilled = useRef(false);

  useEffect(() => {
    if (prefilled.current) return;
    const months = currentDocument?.extractedInfo?.duration;
    if (months) setTermText(String(Math.round(months)));
    prefilled.current = true;
  }, [currentDocument]);

  const termMonths = Number(termText.replace(/[^0-9]/g, ''));
  const hasTerm = termMonths > 0;
  const needsRegistration =
    hasTerm && termMonths >= MANDATORY_REGISTRATION_MONTHS;
  const verdict = hasTerm ? registrationVerdict(termMonths) : null;

  const [district, setDistrict] = useState<string | null>(null);

  // ---- Nearby police stations (OpenStreetMap) ------------------------------
  // The permission prompt only appears when the user taps — never on mount, so
  // the screen stays demo-safe and never blocks on a system dialog.
  const [stations, setStations] = useState<NearbyPlace[]>([]);
  const [stationsState, setStationsState] = useState<
    'idle' | 'loading' | 'ready' | 'empty' | 'denied' | 'error'
  >('idle');

  // One location fix shared by the police and notary lookups, so the second
  // search neither re-prompts nor waits for GPS again. Reused for 5 minutes.
  const coordsRef = useRef<{ lat: number; lon: number; at: number } | null>(null);
  const getCoords = async (): Promise<{ lat: number; lon: number } | null> => {
    const cached = coordsRef.current;
    if (cached && Date.now() - cached.at < 5 * 60_000) return cached;
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') return null;
    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    coordsRef.current = {
      lat: pos.coords.latitude,
      lon: pos.coords.longitude,
      at: Date.now(),
    };
    return coordsRef.current;
  };

  // Results inside Gujarat come from the bundled snapshot; outside, from live OSM.
  const placesSourceNote = () => {
    const c = coordsRef.current;
    return c && !inSnapshotArea(c.lat, c.lon)
      ? 'live'
      : `offline snapshot ${SNAPSHOT_DATE}`;
  };

  const findNearbyStations = async () => {
    setStationsState('loading');
    try {
      const coords = await getCoords();
      if (!coords) {
        setStations([]);
        setStationsState('denied');
        return;
      }
      const found = await fetchNearbyPoliceStations(coords.lat, coords.lon);
      setStations(found);
      setStationsState(found.length > 0 ? 'ready' : 'empty');
    } catch {
      setStations([]);
      setStationsState('error');
    }
  };

  // ---- Notary near me: Google Maps around the user + OSM "notary hubs" -------
  // Individual notaries are rarely on OpenStreetMap in India, so the primary
  // action is a Google Maps search centred on the user; the OSM list shows the
  // courts / registrar offices where notaries actually sit.
  const [notaryCoords, setNotaryCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [hubs, setHubs] = useState<NearbyPlace[]>([]);
  const [hubsState, setHubsState] = useState<
    'idle' | 'loading' | 'ready' | 'empty' | 'denied' | 'error'
  >('idle');

  const findNotaries = async () => {
    setHubsState('loading');
    let coords: { lat: number; lon: number } | null = null;
    try {
      coords = await getCoords();
    } catch {
      coords = null;
    }
    if (!coords) {
      setNotaryCoords(null);
      setHubs([]);
      setHubsState('denied');
      return;
    }
    setNotaryCoords(coords); // the Maps button works even if OSM is down
    try {
      const found = await fetchNotaryHubs(coords.lat, coords.lon);
      setHubs(found);
      setHubsState(found.length > 0 ? 'ready' : 'empty');
    } catch {
      setHubs([]);
      setHubsState('error');
    }
  };

  const openNotaryMaps = () => {
    const url = notaryCoords
      ? mapsSearchNearUrl('notary', notaryCoords.lat, notaryCoords.lon)
      : mapsSearchUrl(officeQuery('notary', district));
    Linking.openURL(url).catch(() => {});
  };

  // ---- Roll-up: which items gate each Phase-4 step -------------------------
  // Depends only on needsRegistration (a rule), never on journeyChecklist, so
  // completing a step can never re-trigger this effect into a loop.
  const requiredByStep = useMemo(
    () =>
      REGISTER_STEP_IDS.map((stepId) => ({
        stepId,
        itemIds: REGISTER_ITEMS.filter(
          (i) =>
            i.stepId === stepId &&
            !i.optional &&
            (!i.onlyIfMandatory || needsRegistration),
        ).map((i) => i.id),
      })),
    [needsRegistration],
  );

  useEffect(() => {
    requiredByStep.forEach(({ stepId, itemIds }) => {
      if (itemIds.length > 0 && itemIds.every((id) => docTracker[id])) {
        completeJourneyStep(stepId);
      }
    });
  }, [requiredByStep, docTracker, completeJourneyStep]);

  const groups = useMemo(
    () =>
      REGISTER_STEP_IDS.map((stepId) => ({
        stepId,
        title:
          journeyChecklist.find((s) => s.id === stepId)?.title ??
          'checklist.stepFallback',
        items: REGISTER_ITEMS.filter(
          (i) => i.stepId === stepId && (!i.onlyIfMandatory || needsRegistration),
        ),
        applicable: REGISTER_STEP_IDS.indexOf(stepId) !== 1 || needsRegistration,
      })),
    [journeyChecklist, needsRegistration],
  );

  const openMaps = (kind: (typeof OFFICE_KINDS)[number]['kind']) => {
    Linking.openURL(mapsSearchUrl(officeQuery(kind, district))).catch(() => {});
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
          <Text style={styles.headerTitle}>Register &amp; Verify</Text>
          <Text style={styles.headerSubtitle}>
            Phase 4 — sub-registrar, police, records
          </Text>
        </View>
        <View style={styles.iconButton} />
      </View>

      <View style={styles.journeyWrap}>
        <JourneyProgressBar />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* ================= Step 1 — the decision ================= */}
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <View style={styles.cardHeadIcon}>
              <Ionicons
                name="help-circle-outline"
                size={18}
                color={Colors.primary}
              />
            </View>
            <View style={styles.cardHeadText}>
              <Text style={styles.cardTitle}>Do you need to register?</Text>
              <Text style={styles.cardSub}>
                The answer depends only on your term
              </Text>
            </View>
          </View>

          <Text style={styles.fieldLabel}>Agreement term (months)</Text>
          <View style={styles.inputWrap}>
            <TextInput
              value={termText}
              onChangeText={setTermText}
              keyboardType="number-pad"
              placeholder="11"
              placeholderTextColor={Colors.textLight}
              style={styles.input}
              accessibilityLabel="Agreement term in months"
            />
            <Text style={styles.inputAffix}>mo</Text>
          </View>

          {verdict ? (
            <View
              style={[
                styles.verdict,
                verdict.need === 'mandatory'
                  ? styles.verdictWarn
                  : styles.verdictOk,
              ]}
            >
              <View style={styles.verdictHead}>
                <Ionicons
                  name={
                    verdict.need === 'mandatory'
                      ? 'alert-circle'
                      : 'information-circle'
                  }
                  size={16}
                  color={
                    verdict.need === 'mandatory' ? Colors.caution : Colors.safe
                  }
                />
                <Text
                  style={[
                    styles.verdictTitle,
                    {
                      color:
                        verdict.need === 'mandatory'
                          ? Colors.caution
                          : Colors.safe,
                    },
                  ]}
                >
                  {verdict.headline}
                </Text>
              </View>
              <Text style={styles.verdictBody}>{verdict.detail}</Text>
              <Text style={styles.verdictBody}>{verdict.tradeoff}</Text>
              <Text style={styles.verdictRule}>
                Rule: Registration Act, 1908 — s.17. Leases of{' '}
                {MANDATORY_REGISTRATION_MONTHS} months or more are compulsorily
                registrable.
              </Text>
            </View>
          ) : (
            <View style={styles.resultEmpty}>
              <Ionicons
                name="information-circle-outline"
                size={18}
                color={Colors.textSecondary}
              />
              <Text style={styles.resultEmptyText}>
                Enter the term to see whether registration is required for your
                agreement.
              </Text>
            </View>
          )}

          <View style={styles.costNote}>
            <Ionicons
              name="cash-outline"
              size={14}
              color={Colors.textSecondary}
            />
            <Text style={styles.costNoteText}>
              Stamp duty (Phase 3) is already paid. The{' '}
              <Text style={styles.costNoteStrong}>registration fee</Text> is a
              separate charge set by the state and collected at the
              Sub-Registrar’s office. We do not estimate it — the exact figure is
              confirmed there.
            </Text>
          </View>
        </View>

        {/* ================= Steps 2–5 — the tracker ================= */}
        <View style={styles.trackerHead}>
          <Text style={styles.sectionTitle}>What to do</Text>
          <Text style={styles.trackerCount}>
            {docTrackerHits(docTracker, groups)} of {visibleCount(groups)} done
          </Text>
        </View>

        {groups.map((group, index) => {
          const done = group.items.filter((i) => docTracker[i.id]).length;
          const complete =
            group.items.length > 0 && done === group.items.length;
          const action = group.applicable
            ? STEP_PORTAL_ACTIONS[group.stepId]
            : undefined;
          return (
            <View key={group.stepId} style={styles.stepCard}>
              <View style={styles.stepHead}>
                <View style={[styles.stepBadge, complete && styles.stepBadgeDone]}>
                  <Text
                    style={[
                      styles.stepBadgeText,
                      complete && styles.stepBadgeTextDone,
                    ]}
                  >
                    {index + 1}
                  </Text>
                </View>
                <Text style={styles.stepTitle}>{t(group.title)}</Text>
                {group.items.length > 0 ? (
                  <Text
                    style={[
                      styles.stepCounter,
                      complete && styles.stepCounterDone,
                    ]}
                  >
                    {done}/{group.items.length}
                  </Text>
                ) : null}
              </View>

              {!group.applicable ? (
                <View style={styles.notNeeded}>
                  <Ionicons
                    name="remove-circle-outline"
                    size={14}
                    color={Colors.textSecondary}
                  />
                  <Text style={styles.notNeededText}>
                    Not needed — your term is under{' '}
                    {MANDATORY_REGISTRATION_MONTHS} months, so registration is
                    optional. Register voluntarily only if you want the stronger
                    proof.
                  </Text>
                </View>
              ) : (
                group.items.map((item) => {
                  const checked = !!docTracker[item.id];
                  return (
                    <PressableScale
                      key={item.id}
                      scaleTo={0.98}
                      style={styles.itemRow}
                      onPress={() => toggleDocItem(item.id)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked }}
                      accessibilityLabel={`${item.label}. Mark as ${
                        checked ? 'not done' : 'done'
                      }.`}
                    >
                      <View
                        style={[
                          styles.checkbox,
                          checked && styles.checkboxChecked,
                        ]}
                      >
                        {checked && (
                          <Ionicons
                            name="checkmark"
                            size={14}
                            color="#FFFFFF"
                            accessibilityElementsHidden
                          />
                        )}
                      </View>
                      <View style={styles.itemBody}>
                        <Text
                          style={[
                            styles.itemLabel,
                            checked && styles.itemLabelDone,
                          ]}
                        >
                          {item.label}
                          {item.optional ? (
                            <Text style={styles.itemOptional}> (optional)</Text>
                          ) : null}
                        </Text>
                        <Text style={styles.itemHint}>{item.hint}</Text>
                      </View>
                    </PressableScale>
                  );
                })
              )}

              {action ? (
                <PressableScale
                  scaleTo={0.98}
                  style={styles.stepAction}
                  onPress={() => Linking.openURL(action.url).catch(() => {})}
                  accessibilityRole="link"
                  accessibilityLabel={`${action.label}. Opens the official portal.`}
                >
                  <Ionicons
                    name={action.icon}
                    size={15}
                    color={Colors.primaryDark}
                  />
                  <View style={styles.stepActionBody}>
                    <Text style={styles.stepActionLabel}>{action.label}</Text>
                    <Text style={styles.stepActionNote}>{action.note}</Text>
                  </View>
                  <Ionicons
                    name="open-outline"
                    size={15}
                    color={Colors.primaryDark}
                  />
                </PressableScale>
              ) : null}
            </View>
          );
        })}

        {/* ================= Find an office ================= */}
        <View style={styles.card}>
          <View style={styles.cardHead}>
            <View style={styles.cardHeadIcon}>
              <Ionicons name="location-outline" size={18} color={Colors.primary} />
            </View>
            <View style={styles.cardHeadText}>
              <Text style={styles.cardTitle}>Find an office</Text>
              <Text style={styles.cardSub}>
                Pick your district, then search Google Maps
              </Text>
            </View>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chips}
          >
            {GUJARAT_DISTRICTS.map((d) => {
              const active = district === d;
              return (
                <PressableScale
                  key={d}
                  scaleTo={0.96}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setDistrict(active ? null : d)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={d}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                  >
                    {d}
                  </Text>
                </PressableScale>
              );
            })}
          </ScrollView>

          {OFFICE_KINDS.filter(
            // Registration is only compulsory at 12 months or more (s.17), so
            // never show a Sub-Registrar booking the user's term does not need.
            (office) => !office.mandatoryOnly || !hasTerm || needsRegistration,
          ).map((office) => {
            const portal = office.portal;
            return (
              <View key={office.kind}>
                <PressableScale
                  scaleTo={0.98}
                  style={styles.officeRow}
                  onPress={() =>
                    portal
                      ? Linking.openURL(portal.url).catch(() => {})
                      : openMaps(office.kind)
                  }
                  accessibilityRole={portal ? 'link' : 'button'}
                  accessibilityLabel={
                    portal
                      ? `${portal.label}. Opens the official portal.`
                      : `Search Google Maps for a ${office.label}${
                          district ? ` in ${district}` : ''
                        }`
                  }
                >
                  <View style={styles.officeIcon}>
                    <Ionicons
                      name={office.icon}
                      size={18}
                      color={Colors.primary}
                    />
                  </View>
                  <View style={styles.officeBody}>
                    <Text style={styles.officeLabel}>{office.label}</Text>
                    <Text style={styles.officeNote}>{office.note}</Text>
                    <Text style={styles.officeMeta}>
                      {portal
                        ? `${portal.label} · official portal`
                        : `Opens Google Maps · ${district ?? 'all of Gujarat'}`}
                    </Text>
                  </View>
                  <Ionicons
                    name="open-outline"
                    size={16}
                    color={Colors.textLight}
                  />
                </PressableScale>

                {portal ? (
                  <PressableScale
                    scaleTo={0.98}
                    style={styles.officeSecondary}
                    onPress={() => openMaps(office.kind)}
                    accessibilityRole="button"
                    accessibilityLabel={`Get directions to a ${office.label}${
                      district ? ` in ${district}` : ''
                    } on Google Maps`}
                  >
                    <Ionicons
                      name="navigate-outline"
                      size={13}
                      color={Colors.primary}
                    />
                    <Text style={styles.officeSecondaryText}>
                      Get directions on Google Maps
                    </Text>
                  </PressableScale>
                ) : null}
              </View>
            );
          })}

          {hasTerm && !needsRegistration ? (
            <View style={styles.officeGatedNote}>
              <Ionicons
                name="remove-circle-outline"
                size={14}
                color={Colors.textSecondary}
              />
              <Text style={styles.officeGatedText}>
                Hidden for your {termMonths}-month term — a Sub-Registrar is only
                compulsory at {MANDATORY_REGISTRATION_MONTHS} months or more.
                Registering voluntarily is still allowed; start on GARVI below.
              </Text>
            </View>
          ) : null}

          <View style={styles.portalRow}>
            <PressableScale
              style={styles.portalLink}
              onPress={() =>
                Linking.openURL(OFFICIAL_PORTALS.garvi.url).catch(() => {})
              }
              accessibilityRole="link"
              accessibilityLabel={OFFICIAL_PORTALS.garvi.label}
            >
              <Ionicons
                name="link-outline"
                size={14}
                color={Colors.primary}
              />
              <Text style={styles.portalLinkText}>
                {OFFICIAL_PORTALS.garvi.label}
              </Text>
            </PressableScale>
            <PressableScale
              style={styles.portalLink}
              onPress={() =>
                Linking.openURL(OFFICIAL_PORTALS.revenue.url).catch(() => {})
              }
              accessibilityRole="link"
              accessibilityLabel={OFFICIAL_PORTALS.revenue.label}
            >
              <Ionicons
                name="link-outline"
                size={14}
                color={Colors.primary}
              />
              <Text style={styles.portalLinkText}>
                {OFFICIAL_PORTALS.revenue.label}
              </Text>
            </PressableScale>
          </View>

          <View style={styles.nearbyBlock}>
            <Text style={styles.nearbyTitle}>Nearby police stations</Text>
            <Text style={styles.nearbySub}>
              From OpenStreetMap, built into the app — instant and works
              offline in Gujarat. File at the station that covers your flat —
              jurisdiction, not distance, decides.
            </Text>

            <PressableScale
              scaleTo={0.98}
              style={styles.nearbyButton}
              onPress={findNearbyStations}
              disabled={stationsState === 'loading'}
              accessibilityRole="button"
              accessibilityLabel="Find police stations near me"
              accessibilityState={{ disabled: stationsState === 'loading' }}
            >
              {stationsState === 'loading' ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="locate-outline" size={16} color="#FFFFFF" />
              )}
              <Text style={styles.nearbyButtonText}>
                {stationsState === 'loading'
                  ? 'Locating…'
                  : stations.length > 0
                    ? 'Search again'
                    : 'Find stations near me'}
              </Text>
            </PressableScale>

            {/* Google Maps has every station; the OSM list below is the instant extra */}
            {stationsState !== 'idle' && stationsState !== 'loading' ? (
              <PressableScale
                scaleTo={0.98}
                style={styles.notaryMapsButton}
                onPress={() => {
                  const c = coordsRef.current;
                  Linking.openURL(
                    c && stationsState !== 'denied'
                      ? mapsSearchNearUrl('police station', c.lat, c.lon)
                      : mapsSearchUrl(officeQuery('police', district)),
                  ).catch(() => {});
                }}
                accessibilityRole="link"
                accessibilityLabel="Open all police stations around you in Google Maps"
              >
                <Ionicons name="map-outline" size={16} color={Colors.primaryDark} />
                <View style={styles.stationBody}>
                  <Text style={styles.notaryMapsTitle}>
                    {stationsState === 'denied'
                      ? `Search police stations${district ? ` in ${district}` : ' in Gujarat'} on Google Maps`
                      : 'See all police stations around you on Google Maps'}
                  </Text>
                  <Text style={styles.stationMeta}>
                    Most complete list, with phone numbers and directions
                  </Text>
                </View>
                <Ionicons name="open-outline" size={15} color={Colors.primaryDark} />
              </PressableScale>
            ) : null}

            {stationsState === 'denied' ||
            stationsState === 'error' ||
            stationsState === 'empty' ? (
              <Text style={styles.nearbyNote}>
                {stationsState === 'denied'
                  ? 'Location permission denied. '
                  : stationsState === 'error'
                    ? 'You are outside Gujarat and the live OpenStreetMap service did not respond. '
                    : 'OpenStreetMap has no station mapped near you. '}
                Use the Google Maps button above for the full list.
              </Text>
            ) : null}

            {stations.length > 0 ? (
              <Text style={styles.hubHeading}>Mapped on OpenStreetMap near you</Text>
            ) : null}
            {stations.map((place) => (
              <PressableScale
                key={place.id}
                scaleTo={0.98}
                style={styles.stationRow}
                onPress={() =>
                  Linking.openURL(mapsCoordUrl(place.lat, place.lon)).catch(
                    () => {},
                  )
                }
                accessibilityRole="link"
                accessibilityLabel={`${place.name}, ${place.distanceKm.toFixed(
                  1,
                )} kilometres away. Open in Google Maps.`}
              >
                <Ionicons
                  name="shield-outline"
                  size={16}
                  color={Colors.primary}
                />
                <View style={styles.stationBody}>
                  <Text style={styles.stationName} numberOfLines={2}>
                    {place.name}
                  </Text>
                  <Text style={styles.stationMeta}>
                    {place.distanceKm.toFixed(1)} km away · straight-line
                  </Text>
                </View>
                <Ionicons
                  name="navigate-outline"
                  size={15}
                  color={Colors.primaryDark}
                />
              </PressableScale>
            ))}

            {stations.length > 0 ? (
              <Text style={styles.osmCredit}>
                {OSM_ATTRIBUTION} · {placesSourceNote()}
              </Text>
            ) : null}
          </View>

          {/* ---- Find a notary near me (Maps + OSM notary hubs) ---- */}
          <View style={styles.nearbyBlock}>
            <Text style={styles.nearbyTitle}>Find a notary near me</Text>
            <Text style={styles.nearbySub}>
              Notaries are rarely mapped individually, so we search Google Maps
              around you and list the courts and registrar offices where
              notaries usually sit.
            </Text>

            <PressableScale
              scaleTo={0.98}
              style={styles.nearbyButton}
              onPress={findNotaries}
              disabled={hubsState === 'loading'}
              accessibilityRole="button"
              accessibilityLabel="Find notaries near me"
              accessibilityState={{ disabled: hubsState === 'loading' }}
            >
              {hubsState === 'loading' ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Ionicons name="locate-outline" size={16} color="#FFFFFF" />
              )}
              <Text style={styles.nearbyButtonText}>
                {hubsState === 'loading'
                  ? 'Locating…'
                  : hubsState === 'idle'
                    ? 'Find notaries near me'
                    : 'Search again'}
              </Text>
            </PressableScale>

            {/* Primary result: Google Maps has the actual notary listings */}
            {hubsState !== 'idle' && hubsState !== 'loading' ? (
              <PressableScale
                scaleTo={0.98}
                style={styles.notaryMapsButton}
                onPress={openNotaryMaps}
                accessibilityRole="link"
                accessibilityLabel={
                  notaryCoords
                    ? 'Open notaries around your location in Google Maps'
                    : `Search Google Maps for notaries${district ? ` in ${district}` : ' in Gujarat'}`
                }
              >
                <Ionicons name="map-outline" size={16} color={Colors.primaryDark} />
                <View style={styles.stationBody}>
                  <Text style={styles.notaryMapsTitle}>
                    {notaryCoords
                      ? 'See notaries around you on Google Maps'
                      : `Search notaries${district ? ` in ${district}` : ' in Gujarat'} on Google Maps`}
                  </Text>
                  <Text style={styles.stationMeta}>
                    Live listings with phone numbers, hours and reviews
                  </Text>
                </View>
                <Ionicons name="open-outline" size={15} color={Colors.primaryDark} />
              </PressableScale>
            ) : null}

            {hubsState === 'denied' || hubsState === 'error' || hubsState === 'empty' ? (
              <Text style={styles.nearbyNote}>
                {hubsState === 'denied'
                  ? 'Location permission denied, so we can only search by district (pick one above). '
                  : hubsState === 'error'
                    ? 'You are outside Gujarat and the live OpenStreetMap service did not respond. '
                    : 'OpenStreetMap has no court or registrar office mapped near you. '}
                Google Maps above is the most complete source.
              </Text>
            ) : null}

            {hubs.length > 0 ? (
              <Text style={styles.hubHeading}>Where notaries usually sit</Text>
            ) : null}
            {hubs.map((place) => (
              <PressableScale
                key={place.id}
                scaleTo={0.98}
                style={styles.stationRow}
                onPress={() =>
                  Linking.openURL(mapsCoordUrl(place.lat, place.lon)).catch(() => {})
                }
                accessibilityRole="link"
                accessibilityLabel={`${place.name}, ${HUB_LABEL[place.hubKind ?? 'office']}, ${place.distanceKm.toFixed(
                  1,
                )} kilometres away. Open in Google Maps.`}
              >
                <Ionicons
                  name={HUB_ICON[place.hubKind ?? 'office']}
                  size={16}
                  color={Colors.primary}
                />
                <View style={styles.stationBody}>
                  <Text style={styles.stationName} numberOfLines={2}>
                    {place.name}
                  </Text>
                  <Text style={styles.stationMeta}>
                    {HUB_LABEL[place.hubKind ?? 'office']} ·{' '}
                    {place.distanceKm.toFixed(1)} km away · straight-line
                  </Text>
                </View>
                <Ionicons name="navigate-outline" size={15} color={Colors.primaryDark} />
              </PressableScale>
            ))}
            {hubs.length > 0 ? (
              <Text style={styles.osmCredit}>
                {OSM_ATTRIBUTION} · {placesSourceNote()}
              </Text>
            ) : null}

            {/* What to carry — the useful part regardless of which notary */}
            <View style={styles.notaryTips}>
              <Text style={styles.notaryTipsTitle}>Before you go to the notary</Text>
              {NOTARY_TIPS.map((tip) => (
                <View key={tip} style={styles.notaryTipRow}>
                  <Text style={styles.notaryTipBullet}>•</Text>
                  <Text style={styles.notaryTipText}>{tip}</Text>
                </View>
              ))}
            </View>

            <View style={styles.portalRow}>
              <PressableScale
                style={styles.portalLink}
                onPress={() =>
                  Linking.openURL(OFFICIAL_PORTALS.notaryPortal.url).catch(() => {})
                }
                accessibilityRole="link"
                accessibilityLabel={`${OFFICIAL_PORTALS.notaryPortal.label}. Official reference, not a search directory.`}
              >
                <Ionicons name="link-outline" size={14} color={Colors.primary} />
                <Text style={styles.portalLinkText}>
                  {OFFICIAL_PORTALS.notaryPortal.label}
                </Text>
              </PressableScale>
            </View>
            <Text style={styles.nearbyNote}>
              The official portal is where notaries are appointed under the
              Notaries Act, 1952. It is a reference, not a “near me” search.
            </Text>
          </View>

          <Text style={styles.officeDisclaimer}>
            There is no official public directory of notaries with locations in
            India, so we never invent addresses. Google Maps holds the live
            listings; the court and office list comes from OpenStreetMap and
            shows where notaries usually practise, not individual notaries
            (unless marked “Notary”).
          </Text>
        </View>

        {/* ---- Phase 6 hand-off: everything for the trip on one page ---- */}
        <PressableScale
          style={styles.kitCta}
          onPress={() => router.push('/visit-kit' as any)}
          accessibilityRole="button"
          accessibilityLabel="Open your visit-day kit"
        >
          <Ionicons name="bag-check" size={22} color="#FFFFFF" />
          <View style={styles.kitCtaText}>
            <Text style={styles.kitCtaTitle}>Ready to go? Open your visit-day kit</Text>
            <Text style={styles.kitCtaSub}>Where to go, who comes, what to carry</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
        </PressableScale>

        {/* ---- Disclaimer ---- */}
        <View style={styles.disclaimer}>
          <Ionicons
            name="information-circle"
            size={18}
            color={Colors.textSecondary}
            accessibilityElementsHidden
          />
          <Text style={styles.disclaimerText}>
            Registration, notarisation and police verification are in-person
            acts. This screen tells you which apply to your term and tracks the
            paper — it cannot perform them. Fees and procedures vary by district;
            confirm at the office or on the official portal.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}

// --- Small pure helpers so the header counter stays readable ---------------
function visibleCount(
  groups: { items: { id: string }[] }[],
): number {
  return groups.reduce((n, g) => n + g.items.length, 0);
}

function docTrackerHits(
  tracker: Record<string, true>,
  groups: { items: { id: string }[] }[],
): number {
  return groups.reduce(
    (n, g) => n + g.items.filter((i) => tracker[i.id]).length,
    0,
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  iconButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: { flex: 1, alignItems: 'center', paddingHorizontal: Spacing.sm },
  headerTitle: { fontSize: FontSize.md, fontWeight: '700', color: Colors.text },
  headerSubtitle: {
    fontSize: FontSize.xs,
    color: Colors.textSecondary,
    marginTop: 2,
  },

  journeyWrap: { paddingHorizontal: Spacing.md, paddingBottom: Spacing.sm },

  scroll: { flex: 1 },
  scrollContent: {
    padding: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.xxl,
  },

  card: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.lg,
    ...Shadows.card,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  cardHeadIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeadText: { flex: 1 },
  cardTitle: { fontSize: FontSize.md, fontWeight: '700', color: Colors.text },
  cardSub: { fontSize: FontSize.xs, color: Colors.textSecondary, marginTop: 2 },

  fieldLabel: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    color: Colors.textSecondary,
    marginBottom: 6,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: BorderRadius.sm,
    paddingHorizontal: Spacing.sm,
    backgroundColor: Colors.surface,
    marginBottom: Spacing.md,
  },
  inputAffix: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.textSecondary,
  },
  input: {
    flex: 1,
    paddingVertical: Spacing.sm + 2,
    fontSize: FontSize.md,
    fontWeight: '600',
    color: Colors.text,
  },

  // Verdict
  verdict: {
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  verdictWarn: { backgroundColor: Colors.cautionBackground },
  verdictOk: { backgroundColor: Colors.safeBackground },
  verdictHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  verdictTitle: { fontSize: FontSize.sm, fontWeight: '800' },
  verdictBody: {
    fontSize: FontSize.xs,
    lineHeight: 18,
    color: Colors.text,
    marginBottom: 6,
  },
  verdictRule: {
    fontSize: 11,
    lineHeight: 15,
    color: Colors.textSecondary,
    fontStyle: 'italic',
  },
  resultEmpty: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    backgroundColor: Colors.background,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.md,
  },
  resultEmptyText: {
    flex: 1,
    fontSize: FontSize.sm,
    lineHeight: 20,
    color: Colors.textSecondary,
  },

  costNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  costNoteText: {
    flex: 1,
    fontSize: FontSize.xs,
    lineHeight: 17,
    color: Colors.textSecondary,
  },
  costNoteStrong: { fontWeight: '800', color: Colors.text },

  // Tracker
  trackerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  sectionTitle: { fontSize: FontSize.lg, fontWeight: '700', color: Colors.text },
  trackerCount: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    color: Colors.primaryDark,
    backgroundColor: Colors.primarySoft,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 4,
    borderRadius: 10,
    overflow: 'hidden',
    fontVariant: ['tabular-nums'],
  },
  stepCard: {
    backgroundColor: Colors.card,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: Spacing.md,
    marginBottom: Spacing.md,
    ...Shadows.card,
  },
  stepHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  stepBadge: {
    width: 24,
    height: 24,
    borderRadius: 7,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeDone: { backgroundColor: Colors.safe },
  stepBadgeText: {
    fontSize: FontSize.xs,
    fontWeight: '800',
    color: Colors.primary,
    fontVariant: ['tabular-nums'],
  },
  stepBadgeTextDone: { color: '#FFFFFF' },
  stepTitle: {
    flex: 1,
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.text,
    lineHeight: 20,
  },
  stepCounter: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    color: Colors.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  stepCounterDone: { color: Colors.safe },
  notNeeded: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  notNeededText: {
    flex: 1,
    fontSize: FontSize.xs,
    lineHeight: 17,
    color: Colors.textSecondary,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxChecked: { backgroundColor: Colors.safe, borderColor: Colors.safe },
  itemBody: { flex: 1 },
  itemLabel: {
    fontSize: FontSize.sm,
    fontWeight: '600',
    color: Colors.text,
    lineHeight: 20,
  },
  itemLabelDone: { color: Colors.textSecondary },
  itemOptional: {
    fontSize: FontSize.xs,
    fontWeight: '600',
    color: Colors.textLight,
  },
  itemHint: {
    fontSize: FontSize.xs,
    lineHeight: 16,
    color: Colors.textSecondary,
    marginTop: 2,
  },

  // Per-step official action (deep-link into the exact government service)
  stepAction: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.sm + 2,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primarySoft,
  },
  stepActionBody: { flex: 1 },
  stepActionLabel: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  stepActionNote: {
    fontSize: 11,
    lineHeight: 15,
    color: Colors.primaryDark,
    marginTop: 2,
    opacity: 0.85,
  },

  // Office finder
  chips: { gap: Spacing.sm, paddingBottom: Spacing.sm },
  chip: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  chipActive: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  chipText: { fontSize: FontSize.xs, fontWeight: '600', color: Colors.text },
  chipTextActive: { color: '#FFFFFF' },

  officeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    paddingVertical: Spacing.md - 4,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  officeIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  officeBody: { flex: 1 },
  officeLabel: { fontSize: FontSize.sm, fontWeight: '700', color: Colors.text },
  officeNote: {
    fontSize: FontSize.xs,
    lineHeight: 16,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  officeMeta: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primary,
    marginTop: 4,
  },
  officeSecondary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 6,
    paddingLeft: 34 + Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  officeSecondaryText: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.primary,
  },

  // Nearby police stations (OpenStreetMap)
  nearbyBlock: {
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  nearbyTitle: { fontSize: FontSize.sm, fontWeight: '700', color: Colors.text },
  nearbySub: {
    fontSize: FontSize.xs,
    lineHeight: 17,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  nearbyButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    paddingVertical: Spacing.sm + 4,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.primary,
  },
  nearbyButtonText: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  nearbyNote: {
    marginTop: Spacing.sm,
    fontSize: FontSize.xs,
    lineHeight: 17,
    color: Colors.textSecondary,
  },
  stationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: Colors.divider,
  },
  stationBody: { flex: 1 },
  stationName: {
    fontSize: FontSize.sm,
    fontWeight: '600',
    color: Colors.text,
    lineHeight: 19,
  },
  stationMeta: {
    fontSize: 11,
    fontWeight: '600',
    color: Colors.textSecondary,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  osmCredit: {
    marginTop: Spacing.sm,
    fontSize: 10,
    color: Colors.textLight,
  },

  // Find a notary near me
  notaryMapsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    padding: Spacing.sm + 2,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    borderColor: `${Colors.primary}40`,
    backgroundColor: Colors.primarySoft,
  },
  notaryMapsTitle: {
    fontSize: FontSize.sm,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  hubHeading: {
    marginTop: Spacing.md,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
    textTransform: 'uppercase',
    color: Colors.textSecondary,
  },
  notaryTips: {
    marginTop: Spacing.md,
    padding: Spacing.sm + 2,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.background,
    borderWidth: 1,
    borderColor: Colors.divider,
    gap: 4,
  },
  notaryTipsTitle: {
    fontSize: FontSize.xs,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: 2,
  },
  notaryTipRow: { flexDirection: 'row', gap: 6 },
  notaryTipBullet: { fontSize: FontSize.xs, color: Colors.primary, lineHeight: 17 },
  notaryTipText: {
    flex: 1,
    fontSize: FontSize.xs,
    lineHeight: 17,
    color: Colors.textSecondary,
  },

  portalRow: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginTop: Spacing.sm },
  portalLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    backgroundColor: Colors.primarySoft,
  },
  portalLinkText: {
    fontSize: 11,
    fontWeight: '700',
    color: Colors.primaryDark,
  },
  officeGatedNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.divider,
  },
  officeGatedText: {
    flex: 1,
    fontSize: FontSize.xs,
    lineHeight: 17,
    color: Colors.textSecondary,
  },
  officeDisclaimer: {
    marginTop: Spacing.sm,
    fontSize: 11,
    lineHeight: 15,
    color: Colors.textSecondary,
    fontStyle: 'italic',
  },

  // Phase 6 hand-off card
  kitCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: BorderRadius.lg,
    backgroundColor: Colors.primary,
    marginBottom: Spacing.md,
  },
  kitCtaText: { flex: 1 },
  kitCtaTitle: { fontSize: FontSize.sm, fontWeight: '800', color: '#FFFFFF' },
  kitCtaSub: { fontSize: FontSize.xs, color: '#FFFFFFCC', marginTop: 2 },
  disclaimer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
    padding: Spacing.md,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  disclaimerText: {
    flex: 1,
    fontSize: FontSize.xs,
    lineHeight: 18,
    color: Colors.textSecondary,
  },
});
