'use client'

import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  Building2, Globe, MapPin, Search, Users, ExternalLink,
  ChevronLeft, ChevronRight, X,
} from 'lucide-react'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { useInterviewerCompanies } from '@/hooks'
import type { InterviewerCompany } from '@/types/interview.types'

function CompanyCard({ c }: { c: InterviewerCompany }) {
  const initials = c.name.slice(0, 2).toUpperCase()

  return (
    <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} layout>
      <Card className="hover:shadow-md transition-shadow h-full">
        <CardContent className="p-5 flex flex-col gap-3 h-full">
          <div className="flex items-center gap-3">
            <Avatar className="h-11 w-11 rounded-lg border">
              <AvatarImage src={c.logo_url} alt={c.name} className="object-cover" />
              <AvatarFallback className="rounded-lg bg-violet-100 text-violet-700 font-semibold text-sm">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <p className="font-semibold text-sm truncate">{c.name}</p>
              <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                <MapPin className="w-3 h-3 flex-shrink-0" />
                {c.location}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {c.industry && (
              <Badge variant="secondary" className="text-xs">{c.industry}</Badge>
            )}
            {c.company_size && (
              <Badge variant="outline" className="text-xs">{c.company_size} employees</Badge>
            )}
            <Badge variant="outline" className="text-xs gap-1">
              <Users className="w-3 h-3" />
              {c.interviewer_count} interviewer{c.interviewer_count !== 1 ? 's' : ''}
            </Badge>
          </div>

          {c.description && (
            <p className="text-xs text-muted-foreground line-clamp-2 flex-1">{c.description}</p>
          )}

          {c.website && (
            <a
              href={c.website}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1 text-xs text-primary hover:underline w-fit mt-auto"
            >
              <Globe className="w-3 h-3" />
              {c.website.replace(/^https?:\/\//, '')}
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          )}
        </CardContent>
      </Card>
    </motion.div>
  )
}

export default function InterviewerCompaniesPage() {
  const [search, setSearch] = useState('')
  const [page,   setPage]   = useState(1)

  const params = { page, ...(search ? { search } : {}) }
  const { data, isLoading } = useInterviewerCompanies(params)

  const companies: InterviewerCompany[] = (data as any)?.results ?? []
  const total: number  = (data as any)?.count ?? 0
  const pageSize = 12
  const totalPages = Math.ceil(total / pageSize)

  return (
    <main className="flex flex-col gap-6 p-4 md:p-6 max-w-6xl mx-auto w-full">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
        <h1 className="text-2xl font-bold" style={{ fontFamily: 'Syne, sans-serif' }}>
          Interviewer Companies
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Consulting and staffing firms operating on this platform
        </p>
      </motion.div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search companies…"
          value={search}
          onChange={e => { setSearch(e.target.value); setPage(1) }}
          className="pl-9"
        />
        {search && (
          <button
            onClick={() => { setSearch(''); setPage(1) }}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {!isLoading && (
        <p className="text-sm text-muted-foreground">
          {total} compan{total !== 1 ? 'ies' : 'y'} registered
        </p>
      )}

      {/* Grid */}
      {isLoading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-44 rounded-xl" />
          ))}
        </div>
      ) : companies.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 gap-3 text-center">
          <div className="w-14 h-14 rounded-full bg-muted flex items-center justify-center">
            <Building2 className="w-7 h-7 text-muted-foreground" />
          </div>
          <p className="font-medium text-muted-foreground">
            {search ? 'No companies match your search' : 'No companies registered yet'}
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {companies.map(c => <CompanyCard key={c.id} c={c} />)}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
          >
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
          >
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      )}
    </main>
  )
}
