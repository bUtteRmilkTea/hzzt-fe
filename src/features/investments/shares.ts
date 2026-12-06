/**
 * Re-exports the generic percentage-sharing logic, now shared with wallets (P20) and investment
 * accounts (P18) under `@/shared/sharing`. Kept here so existing imports in this feature need no
 * change.
 */
export {
  isExactly100,
  isValidPct,
  MAX_PARTICIPANTS,
  type ShareRow,
  shareProblem,
  shareTotal,
  toParticipantsBody,
} from '@/shared/sharing/shareRows'
