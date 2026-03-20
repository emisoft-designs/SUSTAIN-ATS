// client/app/(auth)/sign-up/page.tsx
import { SignUpOptions } from '@/components/auth/sign-up-options'
import { Suspense } from 'react' 

export default function SignUpPage() {
    return (
        <Suspense>
            <SignUpOptions />
        </Suspense>
    )
}