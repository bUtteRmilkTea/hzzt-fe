import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate, useParams } from '@tanstack/react-router'
import { format } from 'date-fns'
import { type ReactNode, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { useSpace } from '@/app/providers/SpaceProvider'
import { applyServerError } from '@/features/auth/useServerErrors'
import { useWallets } from '@/shared/api/wallets'
import { Decimal, parseInput } from '@/shared/money'
import { isValidDay } from '@/shared/period'
import { Button } from '@/shared/ui/Button'
import { CategoryPicker } from '@/shared/ui/CategoryPicker'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { Field } from '@/shared/ui/Field'
import { Input } from '@/shared/ui/Input'
import { MoneyInput } from '@/shared/ui/MoneyInput'
import { Page } from '@/shared/ui/Page'
import { PageHeader } from '@/shared/ui/PageHeader'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { Select } from '@/shared/ui/Select'
import { SheetShell } from '@/shared/ui/SheetShell'
import { useToast } from '@/shared/ui/Toast'
import { type PlanDTO, useCreatePlan, useDeletePlan, usePlans, useUpdatePlan } from './hooks'

const FIELDS = [
  'kind',
  'name',
  'amount',
  'walletId',
  'categoryId',
  'frequency',
  'dayOfMonth',
  'startDate',
  'endDate',
  'note',
] as const

const schema = z.object({
  kind: z.enum(['INCOME', 'EXPENSE']),
  name: z.string().trim().min(1, 'Enter a name').max(60, 'Use at most 60 characters'),
  amount: z
    .string()
    .refine((v) => v !== '' && new Decimal(v).greaterThan(0), 'Enter an amount above zero'),
  walletId: z.string().min(1, 'Choose a wallet'),
  categoryId: z.string(),
  frequency: z.enum(['WEEKLY', 'MONTHLY', 'YEARLY']),
  dayOfMonth: z.string(),
  startDate: z.string().refine(isValidDay, 'Enter a valid date'),
  endDate: z.string().refine((v) => v === '' || isValidDay(v), 'Enter a valid date'),
  note: z.string().max(500, 'Use at most 500 characters'),
})
type Values = z.infer<typeof schema>

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1)

function defaults(p: PlanDTO | undefined): Values {
  if (!p) {
    return {
      kind: 'INCOME',
      name: '',
      amount: '',
      walletId: '',
      categoryId: '',
      frequency: 'MONTHLY',
      dayOfMonth: '',
      startDate: format(new Date(), 'yyyy-MM-dd'),
      endDate: '',
      note: '',
    }
  }
  return {
    kind: p.kind as Values['kind'],
    name: p.name ?? '',
    amount: p.amount ?? '',
    walletId: p.walletId ?? '',
    categoryId: p.categoryId ?? '',
    frequency: p.frequency as Values['frequency'],
    dayOfMonth: p.dayOfMonth ? String(p.dayOfMonth) : '',
    startDate: p.startDate ?? '',
    endDate: p.endDate ?? '',
    note: p.note ?? '',
  }
}

function PlanForm({ plan }: { plan?: PlanDTO }) {
  const { space } = useSpace()
  const navigate = useNavigate()
  const toast = useToast()
  const wallets = useWallets(space.id)
  const create = useCreatePlan(space.id)
  const update = useUpdatePlan(space.id, plan?.id ?? '')
  const del = useDeletePlan(space.id)
  const [formError, setFormError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: defaults(plan) })

  const kind = useWatch({ control, name: 'kind' })
  const frequency = useWatch({ control, name: 'frequency' })
  const walletId = useWatch({ control, name: 'walletId' })
  const startDate = useWatch({ control, name: 'startDate' })
  const wallet = (wallets.data?.items ?? []).find((w) => w.id === walletId)
  const currency = wallet?.currency ?? plan?.walletCurrency ?? space.baseCurrency
  const backToList = () =>
    void navigate({ to: '/s/$spaceId/recurring', params: { spaceId: space.id } })
  const pending = create.isPending || update.isPending

  const submit = handleSubmit((v) => {
    setFormError(null)
    const base = {
      kind: v.kind,
      name: v.name,
      amount: parseInput(v.amount, currency) ?? v.amount,
      walletId: v.walletId,
      frequency: v.frequency,
      startDate: v.startDate,
    }
    const monthly =
      v.frequency === 'MONTHLY' && v.dayOfMonth ? { dayOfMonth: Number(v.dayOfMonth) } : {}
    const onError = (e: unknown) => setFormError(applyServerError(e, setError, FIELDS) ?? null)
    if (plan) {
      update.mutate(
        {
          ...base,
          ...monthly,
          categoryId: v.categoryId || null,
          endDate: v.endDate || null,
          note: v.note.trim() || null,
        },
        {
          onSuccess: () => {
            toast.show('Plan saved', 'success')
            backToList()
          },
          onError,
        },
      )
      return
    }
    create.mutate(
      {
        ...base,
        ...monthly,
        ...(v.categoryId ? { categoryId: v.categoryId } : {}),
        ...(v.endDate ? { endDate: v.endDate } : {}),
        ...(v.note.trim() ? { note: v.note.trim() } : {}),
      },
      {
        onSuccess: () => {
          toast.show('Plan added', 'success')
          backToList()
        },
        onError,
      },
    )
  })

  const togglePause = () =>
    update.mutate(
      { isActive: !plan?.isActive },
      {
        onSuccess: () => toast.show(plan?.isActive ? 'Plan paused' : 'Plan resumed', 'success'),
        onError: () => toast.show("Couldn't change the plan", 'error'),
      },
    )

  const wrap = (children: ReactNode) =>
    plan ? (
      <Page width="form" gap={5}>
        <PageHeader title="Edit plan" />
        {children}
      </Page>
    ) : (
      // Adding opens as the right-side modal over the Recurring page; editing stays a page.
      <SheetShell open onOpenChange={(o) => !o && backToList()} title="Add plan">
        {children}
      </SheetShell>
    )

  return wrap(
    <>
      <form noValidate onSubmit={submit} className="flex flex-col gap-5">
        {formError ? (
          <p role="alert" className="text-sm text-negative">
            {formError}
          </p>
        ) : null}
        <Controller
          control={control}
          name="kind"
          render={({ field }) => (
            <SegmentedControl
              aria-label="Type"
              value={field.value}
              onValueChange={(v) => {
                field.onChange(v)
                setValue('categoryId', '') // a category belongs to one type
              }}
              options={[
                { value: 'INCOME', label: 'Income' },
                { value: 'EXPENSE', label: 'Expense' },
              ]}
            />
          )}
        />
        <Field label="Name" error={errors.name?.message}>
          <Input
            maxLength={60}
            placeholder={kind === 'INCOME' ? 'Salary' : 'Rent'}
            {...register('name')}
          />
        </Field>
        <Field
          label={kind === 'INCOME' ? 'Receive into wallet' : 'Pay from wallet'}
          error={errors.walletId?.message}
        >
          <Select {...register('walletId')}>
            <option value="">Choose a wallet</option>
            {(wallets.data?.items ?? []).map((w) => (
              <option key={w.id} value={w.id}>
                {w.icon} {w.name} · {w.currency}
              </option>
            ))}
          </Select>
        </Field>
        <Controller
          control={control}
          name="amount"
          render={({ field }) => (
            <Field label={`Amount (${currency})`} error={errors.amount?.message}>
              <MoneyInput value={field.value} onChange={field.onChange} currency={currency} />
            </Field>
          )}
        />
        <Controller
          control={control}
          name="categoryId"
          render={({ field }) => (
            <CategoryPicker
              spaceId={space.id}
              type={kind}
              value={field.value || null}
              onChange={(id) => field.onChange(id ?? '')}
              label="Category (optional)"
            />
          )}
        />
        <Controller
          control={control}
          name="frequency"
          render={({ field }) => (
            <SegmentedControl
              aria-label="Repeats"
              value={field.value}
              onValueChange={field.onChange}
              options={[
                { value: 'WEEKLY', label: 'Weekly' },
                { value: 'MONTHLY', label: 'Monthly' },
                { value: 'YEARLY', label: 'Yearly' },
              ]}
            />
          )}
        />
        <Field
          label={frequency === 'MONTHLY' ? 'Starting from' : 'First date'}
          error={errors.startDate?.message}
        >
          <Input type="date" {...register('startDate')} />
        </Field>
        {frequency === 'MONTHLY' ? (
          <Field label="Day of the month">
            <Select {...register('dayOfMonth')}>
              <option value="">
                Same as the start date
                {startDate ? ` (${Number(startDate.slice(8, 10)) || ''})` : ''}
              </option>
              {DAYS.map((d) => (
                <option key={d} value={d}>
                  {d === 31 ? '31 (last day)' : d}
                </option>
              ))}
            </Select>
          </Field>
        ) : null}
        <Field label="Ends on (optional)" error={errors.endDate?.message}>
          <Input type="date" {...register('endDate')} />
        </Field>
        <Field label="Note (optional)" error={errors.note?.message}>
          <Input maxLength={500} {...register('note')} />
        </Field>
        <p className="text-sm text-label-tertiary">
          Nothing is posted by itself. When a plan is due you confirm it, and only then it moves
          money in the wallet.
        </p>
        <Button type="submit" block disabled={pending}>
          {pending ? 'Saving…' : plan ? 'Save plan' : 'Add plan'}
        </Button>
        {plan ? (
          <div className="flex flex-col gap-2">
            {plan.status !== 'ENDED' ? (
              <Button
                type="button"
                variant="secondary"
                block
                onClick={togglePause}
                disabled={update.isPending}
              >
                {plan.isActive ? 'Pause plan' : 'Resume plan'}
              </Button>
            ) : null}
            <Button type="button" variant="ghost" block onClick={() => setConfirmDelete(true)}>
              Delete plan
            </Button>
          </div>
        ) : null}
      </form>
      {plan ? (
        <ConfirmDialog
          open={confirmDelete}
          onOpenChange={setConfirmDelete}
          title="Delete this plan?"
          description="What it already recorded stays in your history."
          confirmLabel="Delete plan"
          destructive
          pending={del.isPending}
          onConfirm={() =>
            del.mutate(plan.id as string, {
              onSuccess: () => {
                toast.show('Plan deleted', 'success')
                backToList()
              },
              onError: () => toast.show("Couldn't delete the plan", 'error'),
            })
          }
        />
      ) : null}
    </>,
  )
}

export function RecurringCreateScreen() {
  return <PlanForm />
}

export function RecurringEditScreen() {
  const { space } = useSpace()
  const { id } = useParams({ strict: false }) as { id: string }
  const plans = usePlans(space.id)
  if (plans.isPending) return <Page width="form" aria-busy="true" />
  const plan = plans.data?.items?.find((p) => p.id === id)
  if (!plan) {
    return (
      <Page width="form">
        <PageHeader title="Plan not found" backToSettings />
        <p className="text-label-secondary">This plan no longer exists.</p>
      </Page>
    )
  }
  return <PlanForm key={plan.id} plan={plan} />
}
