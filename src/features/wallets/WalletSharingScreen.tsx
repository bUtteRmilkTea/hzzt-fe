import { useParams } from '@tanstack/react-router'
import { useSpace } from '@/app/providers/SpaceProvider'
import { SharingEditor } from '@/shared/sharing/SharingEditor'
import { useSetWalletParticipants, useWallet, useWalletParticipants } from './hooks'

/** Owner-only: edit who shares a wallet by percentage. Sharing only changes how it is counted; who can spend from it is unaffected. */
export function WalletSharingScreen() {
  const { space } = useSpace()
  const { id } = useParams({ from: '/_authed/s/$spaceId/wallets/$id/sharing' })
  const wallet = useWallet(space.id, id)
  const sharedIn = wallet.data?.ownership === 'SHARED_IN'
  const participants = useWalletParticipants(space.id, id, Boolean(wallet.data) && !sharedIn)
  const save = useSetWalletParticipants(id)

  return (
    <SharingEditor
      title="Share this wallet"
      description="Add people who share this wallet, with their percentages. Every transaction on it is split between you by that percentage. Sharing only changes how it is counted: who can add transactions is unaffected."
      sharedIn={sharedIn}
      isPending={wallet.isPending || (participants.isPending && !sharedIn)}
      isError={wallet.isError || participants.isError}
      error={participants.error}
      onRetry={() => void participants.refetch()}
      participants={participants.data}
      save={save}
      readOnlyDescription="This wallet is shared with you, so it is read-only."
    />
  )
}
