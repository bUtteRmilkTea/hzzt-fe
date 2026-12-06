import { useSpace } from '@/app/providers/SpaceProvider'
import { Page } from '@/shared/ui/Page'
import { PageHeader } from '@/shared/ui/PageHeader'
import { RecapSection } from './RecapSection'

/** Net worth month by month, on its own page. */
export function RecapScreen() {
  const { space } = useSpace()
  return (
    <Page width="form" gap={5}>
      <PageHeader title="Monthly recap" />
      <RecapSection currency={space.baseCurrency} cashOnly={space.trackingMode === 'CASH_ONLY'} />
    </Page>
  )
}
