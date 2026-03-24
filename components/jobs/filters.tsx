'use client'

/**
 * JobFiltersSidebar — vertical filter panel for the jobs grid.
 *
 * Desktop: rendered as a sticky aside column alongside the job grid.
 * Mobile:  rendered inside a Sheet (drawer) triggered by the mobile Filter button.
 *
 * The component is self-contained — it only needs `filters` (FiltersState)
 * and `jobs` (to derive unique option lists).  No wrapper changes needed when
 * swapping between Sheet and aside usage.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { Input }    from '@/components/ui/input'
import { Button }   from '@/components/ui/button'
import { Badge }    from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Separator } from '@/components/ui/separator'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import {
  Search, MapPin, Briefcase, Building2, X, ArrowUpDown,
  Filter, ChevronDown, ChevronUp,
} from 'lucide-react'
import type { FiltersState, UIJobPost } from '@/types/jobs.types'
import { cn } from '@/lib/utils'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface JobFiltersSidebarProps {
  filters: FiltersState
  /** Used to derive unique location / type / department options */
  jobs: UIJobPost[]
  /** Called when the mobile "Apply" button is tapped inside the Sheet */
  onApply?: () => void
}

// ─────────────────────────────────────────────────────────────────────────────
// FilterSection — collapsible group with a heading and checkbox list
// ─────────────────────────────────────────────────────────────────────────────

interface FilterSectionProps {
  id:       string
  label:    string
  icon:     React.ElementType
  options:  string[]
  selected: string[]
  onToggle: (value: string) => void
}

function FilterSection({ id, label, icon: Icon, options, selected, onToggle }: FilterSectionProps) {
  const [open, setOpen] = useState(true)

  if (options.length === 0) return null

  const headingId = `filter-section-${id}`

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls={`${headingId}-list`}
        className={cn(
          'w-full flex items-center justify-between py-1.5 text-xs font-semibold',
          'uppercase tracking-wider text-muted-foreground hover:text-foreground transition-colors',
        )}
      >
        <span className="flex items-center gap-1.5">
          <Icon className="w-3.5 h-3.5" aria-hidden="true" />
          {label}
          {selected.length > 0 && (
            <Badge className="h-4 px-1.5 text-[10px] leading-none ml-1">{selected.length}</Badge>
          )}
        </span>
        {open
          ? <ChevronUp className="w-3.5 h-3.5" aria-hidden="true" />
          : <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />}
      </button>

      {open && (
        <ul
          id={`${headingId}-list`}
          role="list"
          className="mt-1.5 space-y-1"
          aria-label={`${label} filter options`}
        >
          {options.map((option) => {
            const checked = selected.includes(option)
            const checkId = `filter-${id}-${option}`
            return (
              <li key={option}>
                <label
                  htmlFor={checkId}
                  className={cn(
                    'flex items-center gap-2.5 px-2 py-1.5 rounded-lg cursor-pointer text-sm',
                    'transition-colors hover:bg-muted/60',
                    checked && 'bg-primary/5 text-primary',
                  )}
                >
                  <Checkbox
                    id={checkId}
                    checked={checked}
                    onCheckedChange={() => onToggle(option)}
                    aria-checked={checked}
                  />
                  <span className="leading-none">{option}</span>
                </label>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// JobFiltersSidebar
// ─────────────────────────────────────────────────────────────────────────────

export function JobFiltersSidebar({ filters, jobs, onApply }: JobFiltersSidebarProps) {
  const {
    searchTerm, setSearchTerm,
    statusFilter, setStatusFilter,
    locationFilter, setLocationFilter,
    typeFilter, setTypeFilter,
    departmentFilter, setDepartmentFilter,
    ordering, setOrdering,
    clearFilters, hasActiveFilters,
  } = filters

  // Local debounced input — 350 ms before propagating to parent query state
  const [inputValue, setInputValue] = useState(searchTerm)
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Keep local input in sync when parent resets (e.g. clearFilters)
  useEffect(() => { setInputValue(searchTerm) }, [searchTerm])

  const handleSearchChange = useCallback((value: string) => {
    setInputValue(value)
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => setSearchTerm(value), 350)
  }, [setSearchTerm])

  const handleSearchClear = useCallback(() => {
    setInputValue('')
    if (debounceRef.current) clearTimeout(debounceRef.current)
    setSearchTerm('')
  }, [setSearchTerm])

  const toggle = useCallback(
    (setter: React.Dispatch<React.SetStateAction<string[]>>, value: string) =>
      setter((prev) =>
        prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value],
      ),
    [],
  )

  // Derive unique options from the current job list
  const locations   = Array.from(new Set(jobs.map((j) => j.location).filter(Boolean)))   as string[]
  const types       = Array.from(new Set(jobs.map((j) => j.job_type).filter(Boolean)))   as string[]
  const departments = Array.from(new Set(jobs.map((j) => j.department).filter(Boolean))) as string[]

  return (
    <div className="flex flex-col gap-4 h-full" role="search" aria-label="Job filters">

      {/* ── Search ──────────────────────────────────────────────────────── */}
      <div className="relative">
        <Search
          className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none"
          aria-hidden="true"
        />
        <Input
          placeholder="Search jobs, titles, skills..."
          className="pl-9 h-10 shadow-sm"
          value={inputValue}
          onChange={(e) => handleSearchChange(e.target.value)}
          aria-label="Search jobs"
        />
        {inputValue && (
          <button
            type="button"
            onClick={handleSearchClear}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded"
            aria-label="Clear search"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* ── Sort ────────────────────────────────────────────────────────── */}
      <div>
        <label
          htmlFor="jobs-sort"
          className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5 mb-2"
        >
          <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
          Sort by
        </label>
        <Select value={ordering} onValueChange={setOrdering}>
          <SelectTrigger id="jobs-sort" className="h-9 text-sm shadow-sm">
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="-created_at">Newest first</SelectItem>
            <SelectItem value="created_at">Oldest first</SelectItem>
            <SelectItem value="title">Title A → Z</SelectItem>
            <SelectItem value="-title">Title Z → A</SelectItem>
            <SelectItem value="-applications_count">Most applicants</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Separator />

      {/* ── Filter sections ─────────────────────────────────────────────── */}
      <div className="flex-1 overflow-y-auto space-y-4 pr-0.5">
        <FilterSection
          id="status"
          label="Status"
          icon={Filter}
          options={['Active', 'Paused', 'Draft', 'Closed']}
          selected={statusFilter}
          onToggle={(v) => toggle(setStatusFilter, v)}
        />

        <FilterSection
          id="location"
          label="Location"
          icon={MapPin}
          options={locations}
          selected={locationFilter}
          onToggle={(v) => toggle(setLocationFilter, v)}
        />

        <FilterSection
          id="type"
          label="Job type"
          icon={Briefcase}
          options={types}
          selected={typeFilter}
          onToggle={(v) => toggle(setTypeFilter, v)}
        />

        <FilterSection
          id="dept"
          label="Department"
          icon={Building2}
          options={departments}
          selected={departmentFilter}
          onToggle={(v) => toggle(setDepartmentFilter, v)}
        />
      </div>

      {/* ── Active chips + clear ─────────────────────────────────────────── */}
      {hasActiveFilters && (
        <>
          <Separator />
          <div className="space-y-2">
            <div className="flex flex-wrap gap-1.5">
              {statusFilter.map((s) => (
                <Badge key={s} variant="secondary" className="gap-1 pr-1 text-xs">
                  {s}
                  <button
                    type="button"
                    onClick={() => toggle(setStatusFilter, s)}
                    aria-label={`Remove ${s} filter`}
                    className="ml-0.5 hover:text-destructive focus-visible:outline-none"
                  >
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </Badge>
              ))}
              {locationFilter.map((l) => (
                <Badge key={l} variant="secondary" className="gap-1 pr-1 text-xs bg-emerald-50 text-emerald-700 border-emerald-200">
                  {l}
                  <button type="button" onClick={() => toggle(setLocationFilter, l)} aria-label={`Remove ${l} filter`} className="ml-0.5 hover:text-destructive focus-visible:outline-none">
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </Badge>
              ))}
              {typeFilter.map((t) => (
                <Badge key={t} variant="secondary" className="gap-1 pr-1 text-xs">
                  {t}
                  <button type="button" onClick={() => toggle(setTypeFilter, t)} aria-label={`Remove ${t} filter`} className="ml-0.5 hover:text-destructive focus-visible:outline-none">
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </Badge>
              ))}
              {departmentFilter.map((d) => (
                <Badge key={d} variant="secondary" className="gap-1 pr-1 text-xs bg-amber-50 text-amber-700 border-amber-200">
                  {d}
                  <button type="button" onClick={() => toggle(setDepartmentFilter, d)} aria-label={`Remove ${d} filter`} className="ml-0.5 hover:text-destructive focus-visible:outline-none">
                    <X className="w-3 h-3" aria-hidden="true" />
                  </button>
                </Badge>
              ))}
            </div>

            <Button
              variant="ghost"
              size="sm"
              onClick={clearFilters}
              className="w-full h-8 text-xs gap-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
            >
              <X className="w-3.5 h-3.5" aria-hidden="true" />
              Clear all filters
            </Button>
          </div>
        </>
      )}

      {/* Mobile "Done" button — only rendered when inside a Sheet */}
      {onApply && (
        <Button size="sm" className="w-full mt-2" onClick={onApply}>
          Show results
        </Button>
      )}
    </div>
  )
}
