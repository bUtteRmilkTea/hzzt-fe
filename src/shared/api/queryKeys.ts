/**
 * The single source of cache keys. Every space-scoped key starts with the space id,
 * so switching spaces can never show another space's data (plan 5.1).
 */
export const queryKeys = {
  me: () => ['me'] as const,
  preferences: () => ['me', 'preferences'] as const,
  spaces: () => ['spaces'] as const,
  currencies: () => ['currencies'] as const,
  categorySuggestions: (type: string) => ['category-suggestions', type] as const,
  investmentTypes: () => ['investment-types'] as const,
  sharedInvitations: () => ['shared-investment-invitations'] as const,
  sharedWalletInvitations: () => ['shared-wallet-invitations'] as const,
  sharedAccountInvitations: () => ['shared-investment-account-invitations'] as const,
  instrumentSearch: (kind: string, q: string) => ['instrument-search', kind, q] as const,
  walletCardPresets: () => ['wallet-card-presets'] as const,
  walletCardTemplates: () => ['wallet-card-templates'] as const,
  space: (spaceId: string) => ({
    /** Prefix of every key for this space: used to drop its cache on a switch. */
    all: () => ['space', spaceId] as const,
    members: () => ['space', spaceId, 'members'] as const,
    invitation: () => ['space', spaceId, 'invitation'] as const,
    manualRates: () => ['space', spaceId, 'manual-rates'] as const,
    categories: (type?: string, stats?: boolean) =>
      ['space', spaceId, 'categories', type, stats] as const,
    categoriesAll: () => ['space', spaceId, 'categories'] as const,
    investments: () => ['space', spaceId, 'investments'] as const,
    investment: (id: string) => ['space', spaceId, 'investments', id] as const,
    /** Under `investments()` so every money-moving write refreshes it too. */
    investmentWrappers: () => ['space', spaceId, 'investments', 'wrappers'] as const,
    participants: (id: string) => ['space', spaceId, 'investments', id, 'participants'] as const,
    /** Under `investments()` so every money-moving write refreshes the history too. */
    investmentTrades: (id: string) => ['space', spaceId, 'investments', id, 'trades'] as const,
    investmentValuations: (id: string) =>
      ['space', spaceId, 'investments', id, 'valuations'] as const,
    wallets: () => ['space', spaceId, 'wallets'] as const,
    /** A distinct key (still under the `wallets` prefix, so invalidateMoney's plain `wallets()` still catches it). */
    walletsShared: () => ['space', spaceId, 'wallets', 'shared'] as const,
    wallet: (id: string) => ['space', spaceId, 'wallets', id] as const,
    walletParticipants: (id: string) => ['space', spaceId, 'wallets', id, 'participants'] as const,
    investmentAccounts: () => ['space', spaceId, 'investment-accounts'] as const,
    investmentAccount: (id: string) => ['space', spaceId, 'investment-accounts', id] as const,
    investmentAccountParticipants: (id: string) =>
      ['space', spaceId, 'investment-accounts', id, 'participants'] as const,
    transactions: (filters?: unknown) => ['space', spaceId, 'transactions', filters] as const,
    netWorth: () => ['space', spaceId, 'net-worth'] as const,
    netWorthSummary: () => ['space', spaceId, 'net-worth', 'summary'] as const,
    netWorthHistory: (range: string) => ['space', spaceId, 'net-worth', 'history', range] as const,
    netWorthRecap: (months: number) => ['space', spaceId, 'net-worth', 'recap', months] as const,
    manualAssets: (kind?: string) => ['space', spaceId, 'manual-assets', kind] as const,
    owed: (status: string, walletId: string) =>
      ['space', spaceId, 'manual-assets', 'owed', status, walletId] as const,
    manualAssetsAll: () => ['space', spaceId, 'manual-assets'] as const,
    manualAsset: (id: string) => ['space', spaceId, 'manual-assets', 'one', id] as const,
    manualAssetTransactions: (id: string) =>
      ['space', spaceId, 'manual-assets', 'one', id, 'transactions'] as const,
    goal: (id: string) => ['space', spaceId, 'goals', id] as const,
    dashboard: () => ['space', spaceId, 'dashboard'] as const,
    dashboardView: (view: string, params: unknown) =>
      ['space', spaceId, 'dashboard', view, params] as const,
    goals: () => ['space', spaceId, 'goals'] as const,
    recurringPlans: () => ['space', spaceId, 'recurring-plans'] as const,
  }),
}
