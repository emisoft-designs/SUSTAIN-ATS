'use client'

import Link from 'next/link'
import { User, Building2, UserCheck, ArrowRight } from 'lucide-react'

export default function SignUpPage() {
    return (
        <>
            <div className="mb-8">
                <h2 className="text-2xl font-bold">Create your account</h2>
                <p className="text-muted-foreground mt-1">
                    How will you be using the platform?
                </p>
            </div>

            <div className="space-y-3">
                <Link href="/sign-up/candidate" className="block">
                    <div className="flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:border-primary hover:bg-primary/5 transition-all cursor-pointer group">
                        <div className="w-11 h-11 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0 group-hover:bg-primary/20 transition-colors">
                            <User className="w-5 h-5 text-primary" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="font-semibold text-foreground">I&apos;m looking for a job</p>
                            <p className="text-sm text-muted-foreground mt-0.5">
                                Create a candidate profile and apply to open roles
                            </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors flex-shrink-0" />
                    </div>
                </Link>

                <Link href="/sign-up/recruiter" className="block">
                    <div className="flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:border-primary hover:bg-primary/5 transition-all cursor-pointer group">
                        <div className="w-11 h-11 rounded-xl bg-emerald-100 flex items-center justify-center flex-shrink-0 group-hover:bg-emerald-200 transition-colors">
                            <Building2 className="w-5 h-5 text-emerald-700" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="font-semibold text-foreground">I&apos;m hiring</p>
                            <p className="text-sm text-muted-foreground mt-0.5">
                                Post jobs, review candidates, and manage your pipeline
                            </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors flex-shrink-0" />
                    </div>
                </Link>

                <Link href="/sign-up/interviewer" className="block">
                    <div className="flex items-center gap-4 p-4 rounded-xl border border-border bg-card hover:border-primary hover:bg-primary/5 transition-all cursor-pointer group">
                        <div className="w-11 h-11 rounded-xl bg-violet-100 flex items-center justify-center flex-shrink-0 group-hover:bg-violet-200 transition-colors">
                            <UserCheck className="w-5 h-5 text-violet-700" />
                        </div>
                        <div className="flex-1 min-w-0">
                            <p className="font-semibold text-foreground">I&apos;m an interviewer</p>
                            <p className="text-sm text-muted-foreground mt-0.5">
                                Conduct interviews and evaluate candidates with AI assistance
                            </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors flex-shrink-0" />
                    </div>
                </Link>
            </div>

            <p className="text-center text-sm text-muted-foreground mt-6">
                Already have an account?{' '}
                <Link href="/sign-in" className="text-primary font-medium hover:underline">
                    Sign in
                </Link>
            </p>
        </>
    )
}
