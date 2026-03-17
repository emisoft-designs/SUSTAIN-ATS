"use client"

import { useState, useEffect } from "react"
import Image from "next/image"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { LayoutDashboard, LogOut, ArrowRight, Menu, X } from "lucide-react"
import { useAuth } from "@/hooks/use-auth"
import { ROLE_ROUTES } from "@/constants"
import MobileMenu from "./mobile-menu"

export default function Navbar() {
    const [isScrolled, setIsScrolled] = useState(false)
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
    const { isAuthenticated, logout, user } = useAuth()
    const router = useRouter()

    useEffect(() => {
        const handleScroll = () => setIsScrolled(window.scrollY > 20)
        window.addEventListener("scroll", handleScroll)
        return () => window.removeEventListener("scroll", handleScroll)
    }, [])

    const handleDashboardRedirect = () => {
        const route = user ? (ROLE_ROUTES[user.role] ?? "/candidate/") : "/sign-in"
        router.push(route)
    }

    return (
        <nav
            className={`fixed w-full z-50 transition-all duration-300 ${
                isScrolled
                    ? "bg-background/95 backdrop-blur-md border-b border-border shadow-md"
                    : "bg-transparent"
            }`}
        >
            <div className="max-w-7xl mx-auto px-6 flex justify-between items-center py-3.5">

                {/* Logo */}
                <Link href="/" className="flex items-center gap-3 group">
                    <div className="relative w-12 h-12 rounded-xl overflow-hidden flex-shrink-0 shadow-sm">
                        <Image
                            src="/sustain.png"
                            alt="SUSTAIN"
                            width={48}
                            height={48}
                            className="object-contain w-full h-full"
                            priority
                        />
                    </div>
                    <div className="hidden sm:block">
                        <p className="text-base font-bold text-foreground leading-tight tracking-tight">SUSTAIN</p>
                        <p className="text-[11px] text-muted-foreground leading-tight">Powered by Seefar</p>
                    </div>
                </Link>

                {/* Desktop nav links */}
                <div className="hidden lg:flex gap-8 items-center">
                    {["about", "how-it-works", "impact", "eligibility"].map((section) => (
                        <a
                            key={section}
                            href={`#${section}`}
                            className="text-sm text-muted-foreground hover:text-foreground transition-colors capitalize"
                        >
                            {section.replace(/-/g, " ")}
                        </a>
                    ))}
                    <Link
                        href="/jobs"
                        className="text-sm text-muted-foreground hover:text-foreground transition-colors"
                    >
                        Jobs
                    </Link>
                </div>

                {/* Actions */}
                <div className="flex gap-3 items-center">
                    {isAuthenticated ? (
                        <>
                            <Button
                                variant="ghost"
                                onClick={handleDashboardRedirect}
                                className="hidden sm:flex gap-2"
                            >
                                <LayoutDashboard className="w-4 h-4" />
                                Dashboard
                            </Button>
                            <Button
                                variant="outline"
                                onClick={logout}
                                className="hidden sm:flex gap-2"
                            >
                                <LogOut className="w-4 h-4" />
                                Logout
                            </Button>
                        </>
                    ) : (
                        <>
                            <Link href="/sign-in">
                                <Button variant="ghost" className="hidden sm:block">
                                    Sign In
                                </Button>
                            </Link>
                            <Link href="/sign-up">
                                <Button className="hidden sm:flex items-center gap-2">
                                    Get Started <ArrowRight className="w-4 h-4" />
                                </Button>
                            </Link>
                        </>
                    )}
                    <button
                        className="lg:hidden p-2 rounded-md hover:bg-accent transition-colors"
                        onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                        aria-label="Toggle menu"
                    >
                        {mobileMenuOpen ? (
                            <X className="w-5 h-5 text-foreground" />
                        ) : (
                            <Menu className="w-5 h-5 text-foreground" />
                        )}
                    </button>
                </div>
            </div>

            {mobileMenuOpen && (
                <MobileMenu
                    close={() => setMobileMenuOpen(false)}
                    isAuthenticated={isAuthenticated}
                    onDashboard={handleDashboardRedirect}
                    logout={logout}
                />
            )}
        </nav>
    )
}
