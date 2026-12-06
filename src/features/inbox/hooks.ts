import { useSpace } from '@/app/providers/SpaceProvider'
import { useSharedAccountInvitations } from '@/features/investmentAccounts/hooks'
import { useSharedInvitations } from '@/features/investments/hooks'
import { useSharedWalletInvitations } from '@/features/wallets/hooks'
import { bpsToPct } from '@/shared/sharing/shareRows'

export type InboxKind = 'wallet' | 'account' | 'investment'

/** One pending invitation, whatever it is for, in the shape the inbox shows. */
export interface InboxItem {
  key: string
  kind: InboxKind
  participantId: string
  /** What is being shared, e.g. "Bybit" or "BCA". */
  title: string
  /** A short kind line, e.g. "Wallet · IDR" or "Exchange account". */
  kindLine: string
  icon: string
  ownerName: string
  sharePct: string
  invitedAt: string | undefined
}

const ACCOUNT_KIND: Record<string, string> = {
  SECURITIES: 'Brokerage account',
  EXCHANGE: 'Exchange account',
  FUNDS: 'Funds account',
}

const pct = (inv: { sharePct?: string; shareBps?: number }) =>
  inv.sharePct ?? bpsToPct(inv.shareBps)

/**
 * Every pending invitation for the signed-in person: shared wallets on one side, shared
 * investment accounts and investments on the other. In cash-only tracking mode the investment
 * lists are not asked for (those screens are hidden there too).
 */
export function useInbox() {
  const { space } = useSpace()
  const investing = space.trackingMode !== 'CASH_ONLY'
  const wallets = useSharedWalletInvitations()
  const accounts = useSharedAccountInvitations(investing)
  const investments = useSharedInvitations(investing)

  const walletItems: InboxItem[] = (wallets.data ?? []).map((inv) => ({
    key: `wallet:${inv.participantId}`,
    kind: 'wallet',
    participantId: inv.participantId as string,
    title: inv.wallet?.name ?? 'Wallet',
    kindLine: inv.wallet?.currency ? `Wallet · ${inv.wallet.currency}` : 'Wallet',
    icon: inv.wallet?.icon ?? '💳',
    ownerName: inv.ownerName ?? 'Someone',
    sharePct: pct(inv),
    invitedAt: inv.invitedAt,
  }))

  const investmentItems: InboxItem[] = [
    ...(accounts.data ?? []).map(
      (inv): InboxItem => ({
        key: `account:${inv.participantId}`,
        kind: 'account',
        participantId: inv.participantId as string,
        title: inv.account?.name ?? 'Investment account',
        kindLine: ACCOUNT_KIND[inv.account?.kind ?? ''] ?? 'Investment account',
        icon: '🏦',
        ownerName: inv.ownerName ?? 'Someone',
        sharePct: pct(inv),
        invitedAt: inv.invitedAt,
      }),
    ),
    ...(investments.data ?? []).map(
      (inv): InboxItem => ({
        key: `investment:${inv.participantId}`,
        kind: 'investment',
        participantId: inv.participantId as string,
        title: inv.investment?.name ?? 'Investment',
        kindLine: inv.investment?.symbol ? `Investment · ${inv.investment.symbol}` : 'Investment',
        icon: inv.investment?.icon ?? '📈',
        ownerName: inv.ownerName ?? 'Someone',
        sharePct: pct(inv),
        invitedAt: inv.invitedAt,
      }),
    ),
  ]

  return {
    wallets: walletItems,
    investments: investmentItems,
    count: walletItems.length + investmentItems.length,
    walletsState: {
      isPending: wallets.isPending,
      isError: wallets.isError,
      refetch: wallets.refetch,
    },
    investmentsState: {
      isPending: investing && (accounts.isPending || investments.isPending),
      isError: accounts.isError || investments.isError,
      refetch: () => Promise.all([accounts.refetch(), investments.refetch()]),
    },
    investing,
  }
}
