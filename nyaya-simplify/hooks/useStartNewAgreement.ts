// ---------------------------------------------------------------------------
// R8 — "New agreement" entry point used by Home, the journey card and the
// checklist. The journey checklist tracks ONE agreement, so before scanning a
// different one we tell the user what will happen to their progress:
//   Cancel | Continue current (open checklist) | Scan new
// The reset itself only happens once a new analysis actually finishes
// (AppContext.beginJourneyFor), so backing out of the scan loses nothing.
// ---------------------------------------------------------------------------
import { useCallback } from 'react';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';

import { isRequiredStep } from '@/constants/checklistRules';
import { useAppContext } from '@/contexts/AppContext';
import { useTranslation } from '@/i18n';

export type ScanMode = 'camera' | 'document';

export function useStartNewAgreement() {
  const router = useRouter();
  const { t } = useTranslation();
  const { journeyAgreement, journeyChecklist } = useAppContext();

  const required = journeyChecklist.filter(isRequiredStep);
  const done = required.filter((s) => s.completed).length;
  const total = required.length;
  const inProgress = !!journeyAgreement && done > 0 && done < total;

  return useCallback(
    (mode: ScanMode = 'document') => {
      const goScan = () => router.push({ pathname: '/scan', params: { mode } });
      if (!inProgress || !journeyAgreement) {
        goScan();
        return;
      }
      Alert.alert(
        t('journey.newTitle'),
        t('journey.newBody', { title: journeyAgreement.title, done, total }),
        [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('journey.continueCurrent'), onPress: () => router.push('/checklist' as any) },
          { text: t('journey.scanNew'), onPress: goScan },
        ],
      );
    },
    [inProgress, journeyAgreement, done, total, router, t],
  );
}
