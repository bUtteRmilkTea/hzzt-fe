import type { components } from '@/shared/api/schema'

export {
  ACCOUNT_KIND_LABEL,
  type AccountDTO,
  type AccountKind,
  kindForAssetType,
} from '@/shared/api/investmentAccounts'

type S = components['schemas']

export type AccountParticipantDTO = S['investmentaccounts.ParticipantDTO']
