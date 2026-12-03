import { Link } from '@tanstack/react-router'
import { Mail, Plus } from 'lucide-react'
import { useState } from 'react'
import { useSpace } from '@/app/providers/SpaceProvider'
import { errorMessage } from '@/shared/api/errors'
import { Amount } from '@/shared/ui/Amount'
import { Button } from '@/shared/ui/Button'
import { Card } from '@/shared/ui/Card'
import { EmptyState } from '@/shared/ui/EmptyState'
import { Field } from '@/shared/ui/Field'
import { Input } from '@/shared/ui/Input'
import { Page } from '@/shared/ui/Page'
import { PageHeader } from '@/shared/ui/PageHeader'
import { Select } from '@/shared/ui/Select'
import { SheetShell } from '@/shared/ui/SheetShell'
import { Skeleton } from '@/shared/ui/Skeleton'
import { useToast } from '@/shared/ui/Toast'
import { useCreateInvestmentAccount, useInvestmentAccounts } from './hooks'
import { ACCOUNT_KIND_LABEL, type AccountDTO, type AccountKind } from './types'

function AccountCard({ a, spaceId }: { a: AccountDTO; spaceId: string }) {
  const sharedIn = a.ownership === 'SHARED_IN'
  return (
    <Link
      to="/s/$spaceId/investment-accounts/$id"
      params={{ spaceId, id: a.id as string }}
      className="card-interactive block rounded-lg"
    >
      <Card className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <p className="font-medium">{a.name}</p>
          <span className="rounded-full bg-surface-3 px-2 py-0.5 text-xs text-label-secondary">
            {ACCOUNT_KIND_LABEL[a.kind as AccountKind] ?? a.kind}
          </span>
        </div>
        <p className="text-xl font-medium">
          <Amount value={a.value ?? '0'} currency={a.currency ?? ''} />
        </p>
        <p className="text-sm text-label-secondary">
          {a.holdings ?? 0} holding{a.holdings === 1 ? '' : 's'}
          {sharedIn ? ` · shared with you (${((a.myShareBps ?? 0) / 100).toFixed(2)}%)` : ''}
          {!sharedIn && a.isShared ? ' · shared' : ''}
          {a.archivedAt ? ' · archived' : ''}
        </p>
      </Card>
    </Link>
  )
}

function CreateAccountSheet({ onClose }: { onClose: () => void }) {
  const toast = useToast()
  const create = useCreateInvestmentAccount()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<AccountKind>('SECURITIES')
  const [error, setError] = useState<string | null>(null)

  return (
    <SheetShell open onOpenChange={(open) => !open && onClose()} title="New investment account">
      <div className="flex flex-col gap-4 p-4">
        <Field label="Name">
          <Input
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Binance, Stockbit"
          />
        </Field>
        <Field label="Kind">
          <Select value={kind} onChange={(e) => setKind(e.target.value as AccountKind)}>
            <option value="SECURITIES">Securities account (stocks)</option>
            <option value="EXCHANGE">Exchange (crypto)</option>
            <option value="FUNDS">Funds account (mutual funds, ETFs)</option>
          </Select>
        </Field>
        {error ? (
          <p role="alert" className="text-sm text-negative">
            {error}
          </p>
        ) : null}
        <Button
          disabled={!name.trim() || create.isPending}
          onClick={() =>
            create.mutate(
              { name: name.trim(), kind },
              {
                onSuccess: () => {
                  toast.show('Account created', 'success')
                  onClose()
                },
                onError: (e) => setError(errorMessage(e)),
              },
            )
          }
        >
          {create.isPending ? 'Creating…' : 'Create account'}
        </Button>
      </div>
    </SheetShell>
  )
}

/** A securities account, an exchange or a funds account: groups investments, shows a combined total, and can be shared as a whole (P18). */
export function AccountsScreen() {
  const { space } = useSpace()
  const accounts = useInvestmentAccounts(space.id)
  const [creating, setCreating] = useState(false)

  return (
    <Page gap={5}>
      <PageHeader
        title="Investment accounts"
        action={
          <div className="flex gap-2">
            <Button variant="ghost" size="icon" aria-label="Shared account invitations" asChild>
              <Link to="/invitations/shared">
                <Mail aria-hidden className="size-5" />
              </Link>
            </Button>
            <Button size="sm" onClick={() => setCreating(true)}>
              <Plus aria-hidden className="size-4" />
              New account
            </Button>
          </div>
        }
      />
      {accounts.isPending ? (
        <div className="flex flex-col gap-3" aria-busy="true">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : accounts.isError ? (
        <EmptyState
          title="Couldn't load investment accounts"
          action={<Button onClick={() => void accounts.refetch()}>Try again</Button>}
        />
      ) : accounts.data.length === 0 ? (
        <EmptyState
          title="No investment accounts yet"
          description="Group your holdings under a broker, exchange or funds account to see a combined total and share it as a whole."
          action={<Button onClick={() => setCreating(true)}>New account</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {accounts.data.map((a) => (
            <AccountCard key={a.id} a={a} spaceId={space.id} />
          ))}
        </div>
      )}
      {creating ? <CreateAccountSheet onClose={() => setCreating(false)} /> : null}
    </Page>
  )
}
