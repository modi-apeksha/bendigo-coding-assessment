import type { RiskBand } from '@cq/contract';

export const RISK_BAND_LABELS: Readonly<Record<RiskBand, string>> = {
  LOW: 'Low',
  MEDIUM: 'Medium',
  HIGH: 'High',
};
