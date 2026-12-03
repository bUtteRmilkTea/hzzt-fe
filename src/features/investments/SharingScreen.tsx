import { useParams } from '@tanstack/react-router'
import { useSpace } from '@/app/providers/SpaceProvider'
import { SharingEditor } from '@/shared/sharing/SharingEditor'
import { useInvestment, useParticipants, useSetParticipants } from './hooks'
import { isSharedIn } from './valuation'

/** Owner-only: edit who shares an investment. A full replacement, submittable only at exactly 100.00%. */
export function SharingScreen() {
  const { space } = useSpace()
  const { id } = useParams({ from: '/_authed/s/$spaceId/investments/$id/sharing' })
  const investment = useInvestment(space.id, id)
  const sharedIn = investment.data ? isSharedIn(investment.data) : false
  const participants = useParticipants(space.id, id, Boolean(investment.data) && !sharedIn)
  const save = useSetParticipants(id)

  return (
    <SharingEditor
      title="Share"
      description="Add people who share this investment, with their percentages. Someone with an account gets an invitation; a name-only entry is counted right away."
      sharedIn={sharedIn}
      isPending={investment.isPending || (participants.isPending && !sharedIn)}
      isError={investment.isError || participants.isError}
      error={participants.error}
      onRetry={() => void participants.refetch()}
      participants={participants.data}
      save={save}
      readOnlyDescription="This investment is shared with you, so it is read-only."
    />
  )
}
