// client/app/(auth)/sign-up/candidate/page.tsx
import { CandidateSignUpForm } from '@/components/auth/candidate-sign-up-form'
import { Suspense } from 'react'

export default function CandidateSignUpPage() {
    return (
        <Suspense
            fallback={
                <div className="flex items-center justify-center py-24">
                    <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                </div>
            }
        >
            <CandidateSignUpForm />
        </Suspense>
    )
}