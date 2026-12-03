import { Link, useNavigate, useParams } from '@tanstack/react-router'
import { Archive, ArchiveRestore, Ellipsis, Pencil, Share2, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useSpace } from '@/app/providers/SpaceProvider'
import { useInvestments } from '@/features/investments/hooks'
import { InvestmentRow } from '@/features/investments/InvestmentRow'
import { errorMessage, toAppError } from '@/shared/api/errors'
import { Amount } from '@/shared/ui/Amount'
import { Button } from '@/shared/ui/Button'
import { Card } from '@/shared/ui/Card'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { EmptyState } from '@/shared/ui/EmptyState'
import { Field } from '@/shared/ui/Field'
import { Input } from '@/shared/ui/Input'
import { Page } from '@/shared/ui/Page'
import { PageHeader } from '@/shared/ui/PageHeader'
import { SheetShell } from '@/shared/ui/SheetShell'
import { Skeleton } from '@/shared/ui/Skeleton'
import { useToast } from '@/shared/ui/Toast'
import {
  useDeleteInvestmentAccount,
  useInvestmentAccount,
  useUpdateInvestmentAccount,
} from './hooks'
import { ACCOUNT_KIND_LABEL, type AccountKind } from './types'

const rowBtn =
  'flex min-h-12 w-full items-center gap-3 rounded-md px-3 text-left hover:bg-surface-3'

function RenameSheet({
  id,
  currentName,
  onClose,
}: {
  id: string
  currentName: string
  onClose: () => void
}) {
  const [name, setName] = useState(currentName)
  const [error, setError] = useState<string | null>(null)
  const toast = useToast()
  const update = useUpdateInvestmentAccount(id)
  return (
    <SheetShell open onOpenChange={(open) => !open && onClose()} title="Rename account">
      <div className="flex flex-col gap-4 p-4">
        <Field label="Name">
          <Input value={name} maxLength={60} onChange={(e) => setName(e.target.value)} />
        </Field>
        {error ? (
          <p role="alert" className="text-sm text-negative">
            {error}
          </p>
        ) : null}
        <Button
          disabled={!name.trim() || update.isPending}
          onClick={() =>
            update.mutate(
              { name: name.trim() },
              {
                onSuccess: () => {
                  toast.show('Renamed', 'success')
                  onClose()
                },
                onError: (e) => setError(errorMessage(e)),
              },
            )
          }
        >
          {update.isPending ? 'Saving…' : 'Save'}
        </Button>
      </div>
    </SheetShell>
  )
}

export function AccountDetailScreen() {
  const { space } = useSpace()
  const { id } = useParams({ from: '/_authed/s/$spaceId/investment-accounts/$id/' })
  const navigate = useNavigate()
  const toast = useToast()
  const account = useInvestmentAccount(space.id, id)
  const investments = useInvestments(space.id)
  const update = useUpdateInvestmentAccount(id)
  const del = useDeleteInvestmentAccount()
  const [menu, setMenu] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)

  if (account.isPending)
    return (
      <Page width="wide">
        <Skeleton className="h-48" />
      </Page>
    )
  if (account.isError || !account.data) {
    return (
      <Page width="wide">
        <EmptyState
          title="Couldn't load this account"
          description={account.isError ? errorMessage(account.error) : undefined}
          action={<Button onClick={() => void account.refetch()}>Try again</Button>}
        />
      </Page>
    )
  }

  const a = account.data
  const sharedIn = a.ownership === 'SHARED_IN'
  const holdings = (investments.data?.items ?? []).filter((i) => i.accountId === id)
  const archived = Boolean(a.archivedAt)

  return (
    <Page width="wide" gap={5}>
      <PageHeader
        title={a.name ?? 'Account'}
        action={
          sharedIn ? undefined : (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Account options"
              onClick={() => setMenu(true)}
            >
              <Ellipsis aria-hidden className="size-6" />
            </Button>
          )
        }
      />
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full bg-surface-3 px-2 py-0.5 text-xs text-label-secondary">
          {ACCOUNT_KIND_LABEL[a.kind as AccountKind] ?? a.kind}
        </span>
        {sharedIn ? (
          <span className="rounded-full bg-surface-3 px-2 py-0.5 text-xs text-label-secondary">
            Shared with you · {((a.myShareBps ?? 0) / 100).toFixed(2)}%
          </span>
        ) : a.isShared ? (
          <span className="rounded-full bg-surface-3 px-2 py-0.5 text-xs text-label-secondary">
            Shared
          </span>
        ) : null}
        {archived ? (
          <span className="rounded-full bg-surface-3 px-2 py-0.5 text-xs text-label-secondary">
            Archived
          </span>
        ) : null}
      </div>

      <Card className="flex flex-col gap-1">
        <p className="text-sm text-label-secondary">Combined value</p>
        <p className="text-3xl font-medium">
          <Amount value={a.value ?? '0'} currency={a.currency ?? ''} />
        </p>
        <p className="text-sm text-label-secondary">
          Cost <Amount value={a.cost ?? '0'} currency={a.currency ?? ''} /> · P/L{' '}
          <Amount
            value={a.unrealizedPl ?? '0'}
            currency={a.currency ?? ''}
            tone="auto"
            signDisplay="always"
          />
        </p>
      </Card>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-medium">Holdings</h2>
        {holdings.length === 0 ? (
          <EmptyState
            title="No holdings yet"
            description="Assign an investment to this account from its edit screen."
          />
        ) : (
          <div className="flex flex-col">
            {holdings.map((h) => (
              <InvestmentRow key={h.id} investment={h} spaceId={space.id} />
            ))}
          </div>
        )}
      </section>

      {sharedIn ? null : (
        <SheetShell open={menu} onOpenChange={setMenu} title="Account options">
          <ul className="flex flex-col">
            <li>
              <button
                type="button"
                className={rowBtn}
                onClick={() => {
                  setMenu(false)
                  setRenaming(true)
                }}
              >
                <Pencil aria-hidden className="size-5" /> Rename
              </button>
            </li>
            <li>
              <Link
                to="/s/$spaceId/investment-accounts/$id/sharing"
                params={{ spaceId: space.id, id }}
                className={rowBtn}
                onClick={() => setMenu(false)}
              >
                <Share2 aria-hidden className="size-5" /> Share this account
              </Link>
            </li>
            <li>
              <button
                type="button"
                className={rowBtn}
                onClick={() => {
                  setMenu(false)
                  update.mutate(
                    { archived: !archived },
                    {
                      onSuccess: () => toast.show(archived ? 'Unarchived' : 'Archived', 'success'),
                      onError: (e) => toast.show(errorMessage(e), 'error'),
                    },
                  )
                }}
              >
                {archived ? (
                  <ArchiveRestore aria-hidden className="size-5" />
                ) : (
                  <Archive aria-hidden className="size-5" />
                )}
                {archived ? 'Unarchive' : 'Archive'}
              </button>
            </li>
            <li>
              <button
                type="button"
                className={`${rowBtn} text-negative`}
                onClick={() => {
                  setMenu(false)
                  setConfirmDelete(true)
                }}
              >
                <Trash2 aria-hidden className="size-5" /> Delete account
              </button>
            </li>
          </ul>
        </SheetShell>
      )}

      {renaming ? (
        <RenameSheet id={id} currentName={a.name ?? ''} onClose={() => setRenaming(false)} />
      ) : null}

      <ConfirmDialog
        open={confirmDelete}
        onOpenChange={setConfirmDelete}
        title="Delete this account?"
        description={
          holdings.length > 0
            ? `This account still holds ${holdings.length} investment${holdings.length === 1 ? '' : 's'}; archive it instead, or move them out first.`
            : "This can't be undone."
        }
        confirmLabel="Delete account"
        destructive
        pending={del.isPending}
        onConfirm={() =>
          del.mutate(id, {
            onSuccess: async () => {
              toast.show('Account deleted', 'success')
              await navigate({
                to: '/s/$spaceId/investment-accounts',
                params: { spaceId: space.id },
              })
            },
            onError: (e) => {
              setConfirmDelete(false)
              toast.show(
                toAppError(e).code === 'ACCOUNT_NOT_EMPTY'
                  ? 'This account still holds investments; archive it instead.'
                  : errorMessage(e),
                'error',
              )
            },
          })
        }
      />
    </Page>
  )
}
