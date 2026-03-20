// client/app/(auth)/sign-in/page.tsx
import { SignInForm } from '@/components/auth/sign-in-form'
import { Suspense } from 'react' 

export default function SignInPage() {
    return (
        <Suspense
            fallback={
                <div className="flex items-center justify-center py-24">
                    <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                </div>
            }
        >
            <SignInForm />
        </Suspense>
    )
}