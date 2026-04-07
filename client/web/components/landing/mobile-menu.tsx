"use client"

import Link from "next/link"
import { Button } from "@/components/ui/button"

interface MobileMenuProps {
    close: () => void
    isAuthenticated: boolean
    onDashboard: () => void
    logout: () => void
}

export default function MobileMenu({
    close,
    isAuthenticated,
    onDashboard,
    logout,
}: MobileMenuProps) {
    return (
        <div className="lg:hidden bg-background/95 backdrop-blur-md border-t border-border py-6 px-6 space-y-4">
            {["about", "how-it-works", "impact", "eligibility"].map((section) => (
                <a
                    key={section}
                    href={`#${section}`}
                    onClick={close}
                    className="block text-sm text-muted-foreground hover:text-foreground transition-colors py-2 capitalize"
                >
                    {section.replace(/-/g, " ")}
                </a>
            ))}
            <Link
                href="/jobs"
                onClick={close}
                className="block text-sm text-muted-foreground hover:text-foreground transition-colors py-2"
            >
                Jobs
            </Link>

            <div className="pt-4 flex flex-col gap-2 border-t border-border">
                {isAuthenticated ? (
                    <>
                        <Button
                            onClick={() => { onDashboard(); close() }}
                            className="w-full"
                        >
                            Dashboard
                        </Button>
                        <Button
                            variant="outline"
                            onClick={() => { logout(); close() }}
                            className="w-full"
                        >
                            Logout
                        </Button>
                    </>
                ) : (
                    <>
                        <Link href="/sign-in" onClick={close}>
                            <Button variant="outline" className="w-full">Sign In</Button>
                        </Link>
                        <Link href="/sign-up" onClick={close}>
                            <Button className="w-full">Sign Up</Button>
                        </Link>
                    </>
                )}
            </div>
        </div>
    )
}
