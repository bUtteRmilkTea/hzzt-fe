import { useParams } from '@tanstack/react-router'
import { useSpace } from '@/app/providers/SpaceProvider'
import { SharingEditor } from '@/shared/sharing/SharingEditor'
import { useAccountParticipants, useInvestmentAccount, useSetAccountParticipants } from './hooks'

/** Owner-only: edit who shares an investment account by percentage. Every holding in it, now and later, inherits these shares. */
export function AccountSharingScreen() {
  const { space } = useSpace()
  const { id } = useParams({ from: '/_authed/s/$spaceId/investment-accounts/$id/sharing' })
  const account = useInvestmentAccount(space.id, id)
  const sharedIn = account.data?.ownership === 'SHARED_IN'
  const participants = useAccountParticipants(space.id, id, Boolean(account.data) && !sharedIn)
  const save = useSetAccountParticipants(id)

  return (
    <SharingEditor
      title="Share this account"
      description="Add people who share this account, with their percentages. Every holding in it, now and any added later, is split between you by that percentage."
      sharedIn={sharedIn}
      isPending={account.isPending || (participants.isPending && !sharedIn)}
      isError={account.isError || participants.isError}
      error={participants.error}
      onRetry={() => void participants.refetch()}
      participants={participants.data}
      save={save}
      readOnlyDescription="This account is shared with you, so it is read-only."
    />
  )
}
