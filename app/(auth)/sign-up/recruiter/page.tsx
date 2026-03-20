// client/app/(auth)/sign-up/recruiter/page.tsx
import { RecruiterSignUpForm } from '@/components/auth/recruiter-sign-up-form'
import { Suspense } from 'react' 

export default function RecruiterSignUpPage() {
    return (
        <Suspense
            fallback={
                <div className="flex items-center justify-center py-24">
                    <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                </div>
            }
        >
            <RecruiterSignUpForm />
        </Suspense>
    )
}