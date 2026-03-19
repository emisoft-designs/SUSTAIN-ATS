'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Search, Filter, MapPin, Briefcase, Building2, X, ArrowUpDown } from 'lucide-react'
import type { UIJobPost } from '@/types/jobs.types'
import { cn } from '@/lib/utils'

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export interface FiltersState {
  searchTerm:       string
  setSearchTerm:    (v: string) => void
  statusFilter:     string[]
  setStatusFilter:  React.Dispatch<React.SetStateAction<string[]>>
  locationFilter:   string[]
  setLocationFilter: React.Dispatch<React.SetStateAction<string[]>>
  typeFilter:       string[]
  setTypeFilter:    React.Dispatch<React.SetStateAction<string[]>>
  departmentFilter: string[]
  setDepartmentFilter: React.Dispatch<React.SetStateAction<string[]>>
  ordering:         string
  setOrdering:      (v: string) => void
  clearFilters:     () => void
  hasActiveFilters: boolean
}

interface JobsFiltersProps {
  filters: FiltersState
  /** UIJobPost array — used to derive unique filter options */
  jobs: UIJobPost[]
}

// ─────────────────────────────────────────────────────────────────────────────
// MultiSelectFilter
// ─────────────────────────────────────────────────────────────────────────────

interface MultiSelectFilterProps {
  label:    string
  icon:     React.ElementType
  options:  string[]
  selected: string[]
  onToggle: (value: string) => void
}

function MultiSelectFilter({
  label,
  icon: Icon,
  options,
  selected,
  onToggle,
}: MultiSelectFilterProps) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className={cn(
            'gap-2 h-10 shadow-sm text-sm',
            selected.length > 0 && 'border-primary bg-primary/5 text-primary',
          )}
        >
          <Icon className="h-3.5 w-3.5" />
          {label}
          {selected.length > 0 && (
            <Badge className="ml-1 h-5 px-1.5 text-xs">{selected.length}</Badge>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-52">
        <DropdownMenuLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Filter by {label}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {options.length === 0 ? (
          <div className="px-3 py-2 text-sm text-muted-foreground">No options</div>
        ) : (
          options.map((option) => (
            <DropdownMenuItem
              key={option}
              onSelect={(e) => { e.preventDefault(); onToggle(option) }}
              className="cursor-pointer"
            >
              <Checkbox
                checked={selected.includes(option)}
                className="mr-2.5"
                onCheckedChange={() => onToggle(option)}
              />
              <span className="text-sm">{option}</span>
            </DropdownMenuItem>
          ))
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// JobsFilters
// ─────────────────────────────────────────────────────────────────────────────

export function JobsFilters({ filters, jobs }: JobsFiltersProps) {
  const {
    searchTerm, setSearchTerm,
    statusFilter, setStatusFilter,
    locationFilter, setLocationFilter,
    typeFilter, setTypeFilter,
    departmentFilter, setDepartmentFilter,
    ordering, setOrdering,
    clearFilters, hasActiveFilters,
  } = filters

  // Local input — debounced 350 ms before propagating to parent query state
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

  // Derive unique filter options from the UIJobPost array
  const locations   = Array.from(new Set(jobs.map((j) => j.location).filter(Boolean))) as string[]
  const types       = Array.from(new Set(jobs.map((j) => j.job_type).filter(Boolean))) as string[]
  const departments = Array.from(new Set(jobs.map((j) => j.department).filter(Boolean))) as string[]

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2 items-center">

        {/* Search */}
        <div className="relative flex-1 min-w-[240px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search jobs, titles, skills..."
            className="pl-9 h-10 shadow-sm"
            value={inputValue}
            onChange={(e) => handleSearchChange(e.target.value)}
          />
          {inputValue && (
            <button
              onClick={handleSearchClear}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <MultiSelectFilter
          label="Status" icon={Filter}
          options={['Active', 'Paused', 'Draft', 'Closed']}
          selected={statusFilter}
          onToggle={(v) => toggle(setStatusFilter, v)}
        />
        <MultiSelectFilter
          label="Location" icon={MapPin}
          options={locations}
          selected={locationFilter}
          onToggle={(v) => toggle(setLocationFilter, v)}
        />
        <MultiSelectFilter
          label="Type" icon={Briefcase}
          options={types}
          selected={typeFilter}
          onToggle={(v) => toggle(setTypeFilter, v)}
        />
        <MultiSelectFilter
          label="Dept" icon={Building2}
          options={departments}
          selected={departmentFilter}
          onToggle={(v) => toggle(setDepartmentFilter, v)}
        />

        <Select value={ordering} onValueChange={setOrdering}>
          <SelectTrigger className="w-44 h-10 shadow-sm text-sm gap-2">
            <ArrowUpDown className="w-3.5 h-3.5 text-muted-foreground" />
            <SelectValue placeholder="Sort by" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="-created_at">Newest first</SelectItem>
            <SelectItem value="created_at">Oldest first</SelectItem>
            <SelectItem value="title">A to Z</SelectItem>
            <SelectItem value="-title">Z to A</SelectItem>
            <SelectItem value="-applications_count">Most applicants</SelectItem>
          </SelectContent>
        </Select>

        {hasActiveFilters && (
          <Button
            variant="ghost"
            onClick={clearFilters}
            className="h-10 gap-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
          >
            <X className="w-3.5 h-3.5" />
            Clear all
          </Button>
        )}
      </div>

      {/* Active filter chips */}
      {hasActiveFilters && (
        <div className="flex flex-wrap gap-1.5">
          {statusFilter.map((s) => (
            <Badge key={s} variant="secondary" className="gap-1 pr-1">
              {s}
              <button onClick={() => toggle(setStatusFilter, s)} className="ml-0.5 hover:text-destructive">
                <X className="w-3 h-3" />
              </button>
            </Badge>
          ))}
          {locationFilter.map((l) => (
            <Badge key={l} variant="secondary" className="gap-1 pr-1 bg-emerald-50 text-emerald-700 border-emerald-200">
              {l}
              <button onClick={() => toggle(setLocationFilter, l)} className="ml-0.5 hover:text-destructive">
                <X className="w-3 h-3" />
              </button>
            </Badge>
          ))}
          {typeFilter.map((t) => (
            <Badge key={t} variant="secondary" className="gap-1 pr-1">
              {t}
              <button onClick={() => toggle(setTypeFilter, t)} className="ml-0.5 hover:text-destructive">
                <X className="w-3 h-3" />
              </button>
            </Badge>
          ))}
          {departmentFilter.map((d) => (
            <Badge key={d} variant="secondary" className="gap-1 pr-1 bg-amber-50 text-amber-700 border-amber-200">
              {d}
              <button onClick={() => toggle(setDepartmentFilter, d)} className="ml-0.5 hover:text-destructive">
                <X className="w-3 h-3" />
              </button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  )
}









// 'use client'

// import { useCallback, useEffect, useRef, useState } from 'react'
// import { Input } from '@/components/ui/input'
// import { Button } from '@/components/ui/button'
// import { Badge } from '@/components/ui/badge'
// import { Checkbox } from '@/components/ui/checkbox'
// import {
//   DropdownMenu, DropdownMenuContent, DropdownMenuItem,
//   DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
// } from '@/components/ui/dropdown-menu'
// import {
//   Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
// } from '@/components/ui/select'
// import { Search, Filter, MapPin, Briefcase, Building2, X, ArrowUpDown } from 'lucide-react'
// import type { Job } from '@/types/jobs'
// import { cn } from '@/lib/utils'

// interface FiltersState {
//   searchTerm: string
//   setSearchTerm: (v: string) => void
//   statusFilter: string[]
//   setStatusFilter: React.Dispatch<React.SetStateAction<string[]>>
//   locationFilter: string[]
//   setLocationFilter: React.Dispatch<React.SetStateAction<string[]>>
//   typeFilter: string[]
//   setTypeFilter: React.Dispatch<React.SetStateAction<string[]>>
//   departmentFilter: string[]
//   setDepartmentFilter: React.Dispatch<React.SetStateAction<string[]>>
//   ordering: string
//   setOrdering: (v: string) => void
//   clearFilters: () => void
//   hasActiveFilters: boolean
// }

// interface JobsFiltersProps {
//   filters: FiltersState
//   jobs: Job[]
// }

// function MultiSelectFilter({
//   label,
//   icon: Icon,
//   options,
//   selected,
//   onToggle,
// }: {
//   label: string
//   icon: React.ElementType
//   options: string[]
//   selected: string[]
//   onToggle: (value: string) => void
// }) {
//   return (
//     <DropdownMenu>
//       <DropdownMenuTrigger asChild>
//         <Button
//           variant="outline"
//           className={cn(
//             'gap-2 h-10 shadow-sm text-sm',
//             selected.length > 0 && 'border-primary bg-primary/5 text-primary',
//           )}
//         >
//           <Icon className="h-3.5 w-3.5" />
//           {label}
//           {selected.length > 0 && (
//             <Badge className="ml-1 h-5 px-1.5 text-xs">
//               {selected.length}
//             </Badge>
//           )}
//         </Button>
//       </DropdownMenuTrigger>
//       <DropdownMenuContent align="start" className="w-52">
//         <DropdownMenuLabel className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
//           Filter by {label}
//         </DropdownMenuLabel>
//         <DropdownMenuSeparator />
//         {options.length === 0 ? (
//           <div className="px-3 py-2 text-sm text-muted-foreground">No options</div>
//         ) : (
//           options.map((option) => (
//             <DropdownMenuItem
//               key={option}
//               onSelect={(e) => { e.preventDefault(); onToggle(option) }}
//               className="cursor-pointer"
//             >
//               <Checkbox
//                 checked={selected.includes(option)}
//                 className="mr-2.5"
//                 onCheckedChange={() => onToggle(option)}
//               />
//               <span className="text-sm">{option}</span>
//             </DropdownMenuItem>
//           ))
//         )}
//       </DropdownMenuContent>
//     </DropdownMenu>
//   )
// }

// export function JobsFilters({ filters, jobs }: JobsFiltersProps) {
//   const {
//     searchTerm, setSearchTerm,
//     statusFilter, setStatusFilter,
//     locationFilter, setLocationFilter,
//     typeFilter, setTypeFilter,
//     departmentFilter, setDepartmentFilter,
//     ordering, setOrdering,
//     clearFilters, hasActiveFilters,
//   } = filters

//   // Local input value — debounce 350 ms before propagating to parent query state
//   const [inputValue, setInputValue] = useState(searchTerm)
//   const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null)

//   // Keep local input in sync when parent resets (e.g. clearFilters)
//   useEffect(() => {
//     setInputValue(searchTerm)
//   }, [searchTerm])

//   const handleSearchChange = useCallback(
//     (value: string) => {
//       setInputValue(value)
//       if (debounceRef.current) clearTimeout(debounceRef.current)
//       debounceRef.current = setTimeout(() => setSearchTerm(value), 350)
//     },
//     [setSearchTerm],
//   )

//   const handleSearchClear = useCallback(() => {
//     setInputValue('')
//     if (debounceRef.current) clearTimeout(debounceRef.current)
//     setSearchTerm('')
//   }, [setSearchTerm])

//   const toggle = useCallback(
//     (setter: React.Dispatch<React.SetStateAction<string[]>>, value: string) => {
//       setter((prev) =>
//         prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value],
//       )
//     },
//     [],
//   )

//   const locations = Array.from(new Set(jobs.map((j) => j.location).filter(Boolean)))
//   const types = Array.from(new Set(jobs.map((j) => j.job_type).filter(Boolean)))
//   const departments = Array.from(new Set(jobs.map((j) => j.department).filter(Boolean)))

//   return (
//     <div className="space-y-3">
//       <div className="flex flex-wrap gap-2 items-center">
//         {/* Search */}
//         <div className="relative flex-1 min-w-[240px]">
//           <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
//           <Input
//             placeholder="Search jobs, titles, skills..."
//             className="pl-9 h-10 shadow-sm"
//             value={inputValue}
//             onChange={(e) => handleSearchChange(e.target.value)}
//           />
//           {inputValue && (
//             <button
//               onClick={handleSearchClear}
//               className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
//             >
//               <X className="w-3.5 h-3.5" />
//             </button>
//           )}
//         </div>

//         <MultiSelectFilter label="Status" icon={Filter} options={['Active', 'Paused', 'Closed', 'Draft']} selected={statusFilter} onToggle={(v) => toggle(setStatusFilter, v)} />
//         <MultiSelectFilter label="Location" icon={MapPin} options={locations} selected={locationFilter} onToggle={(v) => toggle(setLocationFilter, v)} />
//         <MultiSelectFilter label="Type" icon={Briefcase} options={types} selected={typeFilter} onToggle={(v) => toggle(setTypeFilter, v)} />
//         <MultiSelectFilter label="Dept" icon={Building2} options={departments} selected={departmentFilter} onToggle={(v) => toggle(setDepartmentFilter, v)} />

//         <Select value={ordering} onValueChange={setOrdering}>
//           <SelectTrigger className="w-44 h-10 shadow-sm text-sm gap-2">
//             <ArrowUpDown className="w-3.5 h-3.5 text-muted-foreground" />
//             <SelectValue placeholder="Sort by" />
//           </SelectTrigger>
//           <SelectContent>
//             <SelectItem value="-posted_date">Newest first</SelectItem>
//             <SelectItem value="posted_date">Oldest first</SelectItem>
//             <SelectItem value="title">A to Z</SelectItem>
//             <SelectItem value="-title">Z to A</SelectItem>
//             <SelectItem value="-applicants_count">Most applicants</SelectItem>
//           </SelectContent>
//         </Select>

//         {hasActiveFilters && (
//           <Button variant="ghost" onClick={clearFilters} className="h-10 gap-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10">
//             <X className="w-3.5 h-3.5" />
//             Clear all
//           </Button>
//         )}
//       </div>

//       {/* Active filter chips */}
//       {hasActiveFilters && (
//         <div className="flex flex-wrap gap-1.5">
//           {statusFilter.map((s) => (
//             <Badge key={s} variant="secondary" className="gap-1 pr-1">
//               {s}
//               <button onClick={() => toggle(setStatusFilter, s)} className="ml-0.5 hover:text-destructive">
//                 <X className="w-3 h-3" />
//               </button>
//             </Badge>
//           ))}
//           {locationFilter.map((l) => (
//             <Badge key={l} variant="secondary" className="gap-1 pr-1 bg-emerald-50 text-emerald-700 border-emerald-200">
//               {l}
//               <button onClick={() => toggle(setLocationFilter, l)} className="ml-0.5 hover:text-destructive">
//                 <X className="w-3 h-3" />
//               </button>
//             </Badge>
//           ))}
//           {typeFilter.map((t) => (
//             <Badge key={t} variant="secondary" className="gap-1 pr-1">
//               {t}
//               <button onClick={() => toggle(setTypeFilter, t)} className="ml-0.5 hover:text-destructive">
//                 <X className="w-3 h-3" />
//               </button>
//             </Badge>
//           ))}
//           {departmentFilter.map((d) => (
//             <Badge key={d} variant="secondary" className="gap-1 pr-1 bg-amber-50 text-amber-700 border-amber-200">
//               {d}
//               <button onClick={() => toggle(setDepartmentFilter, d)} className="ml-0.5 hover:text-destructive">
//                 <X className="w-3 h-3" />
//               </button>
//             </Badge>
//           ))}
//         </div>
//       )}
//     </div>
//   )
// }
