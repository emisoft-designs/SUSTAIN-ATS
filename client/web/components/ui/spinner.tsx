'use client'

/**
 * Spinner — unified loading indicator system
 *
 * Variants
 *   PageSpinner     Full-viewport centred, used in AuthGuard / route transitions
 *   SectionSpinner  Fills its parent (min-h-[200px]), used in page sections
 *   CardSpinner     Centred inside a Card body, used while fetching card data
 *   TableSkeleton   Animated skeleton rows replacing tbody during data fetch
 *   InlineSpinner   Small ring beside text / inside buttons
 *   DotPulse        3-dot bounce for AI streaming / chat
 *   Spinner         Drop-in Loader2 icon (backwards-compatible default export)
 *
 * Size scale
 *   xs  12px   inline text, tight badge
 *   sm  16px   toolbar, action buttons
 *   md  24px   default — sidebar, card sub-sections
 *   lg  40px   page sections, dialogs
 *   xl  56px   full-page hero
 */

import { cn } from '@/lib/utils'
import { Loader2Icon } from 'lucide-react'

// ── Size map ──────────────────────────────────────────────────────────────────
type Size = 'xs' | 'sm' | 'md' | 'lg' | 'xl'

const RING: Record<Size, string> = {
  xs: 'h-3   w-3   border',
  sm: 'h-4   w-4   border',
  md: 'h-6   w-6   border-2',
  lg: 'h-10  w-10  border-2',
  xl: 'h-14  w-14  border-[3px]',
}

// ── Core ring ─────────────────────────────────────────────────────────────────
interface RingProps { size?: Size; className?: string }

export function SpinnerRing({ size = 'md', className }: RingProps) {
  return (
    <div
      aria-label="Loading"
      role="status"
      className={cn(
        'rounded-full border-primary/20 border-t-primary animate-spin shrink-0',
        RING[size],
        className,
      )}
    />
  )
}

// ── Full-viewport page loader ─────────────────────────────────────────────────
export function PageSpinner({ message }: { message?: string }) {
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background/80 backdrop-blur-sm gap-4">
      <div className="relative flex items-center justify-center">
        <div className="absolute h-16 w-16 rounded-full border-[3px] border-primary/10 animate-[spin_3s_linear_infinite]" />
        <div className="absolute h-12 w-12 rounded-full border-2 border-primary/20 animate-[spin_2s_linear_infinite_reverse]" />
        <SpinnerRing size="xl" />
      </div>
      {message && <p className="text-sm text-muted-foreground animate-pulse">{message}</p>}
    </div>
  )
}

// ── Section loader — fills a positioned parent ────────────────────────────────
export function SectionSpinner({ message }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center min-h-[220px] w-full gap-3">
      <div className="relative flex items-center justify-center">
        <div className="absolute h-12 w-12 rounded-full border-2 border-primary/10 animate-[spin_3s_linear_infinite]" />
        <SpinnerRing size="lg" />
      </div>
      {message && <p className="text-xs text-muted-foreground">{message}</p>}
    </div>
  )
}

// ── Card body loader ──────────────────────────────────────────────────────────
export function CardSpinner({ message }: { message?: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 gap-3">
      <SpinnerRing size="lg" />
      {message && <p className="text-xs text-muted-foreground">{message}</p>}
    </div>
  )
}

// ── Skeleton table rows ────────────────────────────────────────────────────────
interface TableSkeletonProps {
  rows?: number
  /** Width classes per column, e.g. ['w-40', 'w-24', 'w-16'] */
  widths?: string[]
}

export function TableSkeleton({ rows = 5, widths = ['w-40', 'w-24', 'w-24', 'w-20', 'w-16'] }: TableSkeletonProps) {
  return (
    <>
      {Array.from({ length: rows }).map((_, r) => (
        <tr key={r} className="border-b last:border-0">
          {widths.map((w, c) => (
            <td key={c} className="px-4 py-3">
              {c === 0 ? (
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-full bg-muted animate-pulse shrink-0" />
                  <div className={cn('h-3.5 rounded bg-muted animate-pulse', w)} />
                </div>
              ) : (
                <div className={cn('h-3.5 rounded bg-muted animate-pulse', w)} />
              )}
            </td>
          ))}
        </tr>
      ))}
    </>
  )
}

// ── Inline spinner — buttons, badges ─────────────────────────────────────────
export function InlineSpinner({ size = 'sm', className }: RingProps) {
  return <SpinnerRing size={size} className={className} />
}

// ── 3-dot pulse — AI streaming, chat ────────────────────────────────────────
export function DotPulse({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-1', className)} role="status" aria-label="Loading">
      {[0, 1, 2].map(i => (
        <span
          key={i}
          className="h-1.5 w-1.5 rounded-full bg-current animate-bounce"
          style={{ animationDelay: `${i * 0.15}s` }}
        />
      ))}
    </span>
  )
}

// ── Backwards-compatible default Spinner (Loader2 icon) ───────────────────────
function Spinner({ className, ...props }: React.ComponentProps<'svg'>) {
  return (
    <Loader2Icon
      role="status"
      aria-label="Loading"
      className={cn('size-4 animate-spin', className)}
      {...props}
    />
  )
}

export { Spinner }
