

import { Link } from 'react-router-dom'
import { ArrowRight, Globe, Users, Award, MapPin, TrendingUp, BookOpen, Zap, CheckCircle, Building2, GraduationCap, Briefcase, Target, Shield, Heart } from 'lucide-react'
import { Button } from '../components/ui/button'
import { Card } from '../components/ui/card'
import { ThemeSwitcher } from '../components/common/ThemeSwitcher'

import { useState, useEffect } from 'react'

import '../styles/landing.css'
export default function HomePage() {
  const [isScrolled, setIsScrolled] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20)
    }
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Navigation */}
      <nav className={`fixed top-0 w-full z-50 transition-all duration-300 ${
        isScrolled 
          ? 'bg-background/95 backdrop-blur-md border-b border-border shadow-lg' 
          : 'bg-transparent'
      }`}>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            {/* Logo */}
            <Link to="/" className="flex items-center gap-3 group">
              <div className="w-14 h-14 rounded-xl gradient-sustain-blue-green flex items-center justify-center shadow-lg group-hover:shadow-xl group-hover:scale-105 transition-all duration-300">
                <img 
                  src="/sustain.png" 
                  width={56} 
                  height={56} 
                  alt='SUSTAIN Logo' 
                  className="object-contain"
                />
              </div>
              <div className="hidden sm:block">
                <div className="text-xl font-bold text-foreground font-montserrat">SUSTAIN</div>
                <div className="text-xs text-muted-foreground font-source-sans">Powered by Seefar</div>
              </div>
            </Link>

            {/* Desktop Navigation */}
            <div className="hidden lg:flex items-center gap-8">
              <a href="#about" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors font-source-sans relative group">
                About
                <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-sustain-primary group-hover:w-full transition-all duration-300"></span>
              </a>
              <a href="#how-it-works" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors font-source-sans relative group">
                How It Works
                <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-sustain-primary group-hover:w-full transition-all duration-300"></span>
              </a>
              <a href="#impact" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors font-source-sans relative group">
                Impact
                <span className="absolute -bottom-1 left-0 w-0.5 bg-sustain-primary group-hover:w-full transition-all duration-300"></span>
              </a>
              <a href="#eligibility" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors font-source-sans relative group">
                Eligibility
                <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-sustain-primary group-hover:w-full transition-all duration-300"></span>
              </a>
              <a href="/jobs" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors font-source-sans relative group">
                Jobs
                <span className="absolute -bottom-1 left-0 w-0 h-0.5 bg-sustain-primary group-hover:w-full transition-all duration-300"></span>
              </a>
            </div>

            {/* Right side buttons */}
            <div className="flex items-center gap-3">
              <ThemeSwitcher />
              <Link to="/auth/select" className="hidden sm:block">
                <Button className="bg-sustain-primary hover:bg-sustain-primary/90 font-montserrat text-sm shadow-lg hover:shadow-xl transition-all duration-300">
                  Get Started
                  <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
              
              {/* Mobile menu button */}
              <button 
                className="lg:hidden p-2 text-muted-foreground hover:text-foreground"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {mobileMenuOpen ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  )}
                </svg>
              </button>
            </div>
          </div>

          {/* Mobile Menu */}
          {mobileMenuOpen && (
            <div className="lg:hidden py-4 border-t border-border bg-background/95 backdrop-blur-md">
              <div className="flex flex-col gap-4">
                <a href="#about" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors font-source-sans" onClick={() => setMobileMenuOpen(false)}>About</a>
                <a href="#how-it-works" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors font-source-sans" onClick={() => setMobileMenuOpen(false)}>How It Works</a>
                <a href="#impact" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors font-source-sans" onClick={() => setMobileMenuOpen(false)}>Impact</a>
                <a href="#eligibility" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors font-source-sans" onClick={() => setMobileMenuOpen(false)}>Eligibility</a>
                <a href="/jobs" className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors font-source-sans" onClick={() => setMobileMenuOpen(false)}>Jobs</a>
                <Link to="/auth/select" className="sm:hidden">
                  <Button className="w-full bg-sustain-primary hover:bg-sustain-primary/90 font-montserrat text-sm">
                    Get Started
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* Hero Section */}
      <section className="relative pt-32 pb-24 lg:pt-40 lg:pb-32 px-4 sm:px-6 lg:px-8 overflow-hidden">
        {/* Animated background elements */}
        <div className="absolute top-20 left-1/4 w-96 h-96 bg-sustain-primary/10 rounded-full blur-3xl animate-pulse -z-10" />
        <div className="absolute bottom-20 right-1/4 w-[500px] h-[500px] bg-sustain-secondary/10 rounded-full blur-3xl animate-pulse -z-10" style={{ animationDelay: '1s' }} />
        <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-sustain-accent/5 rounded-full blur-3xl -z-10" />

        <div className="max-w-5xl mx-auto text-center relative z-10">
          {/* EU Funded Badge */}
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-sustain-primary/10 border border-sustain-primary/20 mb-6">
            <Shield className="w-4 h-4 text-sustain-primary" />
            <span className="text-sm font-medium text-sustain-primary font-source-sans">EU-Funded Initiative</span>
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-7xl font-bold text-foreground mb-6 leading-tight font-montserrat">
            Scaling Up STEM Talent
            <span className="block gradient-sustain text-transparent bg-clip-text mt-2">
              from Africa to Europe
            </span>
          </h1>
          
          <p className="text-base sm:text-lg lg:text-xl text-muted-foreground mb-8 max-w-3xl mx-auto leading-relaxed font-source-sans">
            A pioneering EU-funded initiative by <span className="font-semibold text-foreground">Seefar Foundation</span>, connecting Nigerian STEM professionals with sustainable career opportunities in Germany and Ireland. Building legal, ethical pathways for talent mobility.
          </p>

          {/* Key Stats */}
          <div className="grid grid-cols-3 gap-4 max-w-2xl mx-auto mb-12">
            <div className="text-center">
              <div className="text-2xl sm:text-3xl font-bold text-sustain-primary font-montserrat">240+</div>
              <div className="text-xs sm:text-sm text-muted-foreground font-source-sans">Placements</div>
            </div>
            <div className="text-center border-x border-border">
              <div className="text-2xl sm:text-3xl font-bold text-sustain-secondary font-montserrat">2027</div>
              <div className="text-xs sm:text-sm text-muted-foreground font-source-sans">Target Year</div>
            </div>
            <div className="text-center">
              <div className="text-2xl sm:text-3xl font-bold text-sustain-accent font-montserrat">3</div>
              <div className="text-xs sm:text-sm text-muted-foreground font-source-sans">Countries</div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/auth/select">
              <Button size="lg" className="bg-sustain-primary hover:bg-sustain-primary/90 hover:shadow-2xl hover:shadow-sustain-primary/30 text-white border-0 gap-2 font-montserrat transition-all duration-300 text-base">
                Apply Now 
                <ArrowRight className="w-5 h-5" />
              </Button>
            </Link>
            <a href="#about">
              <Button size="lg" variant="outline" className="border-sustain-primary/50 text-sustain-primary hover:bg-sustain-primary/10 font-montserrat text-base transition-all duration-300">
                Learn More
              </Button>
            </a>
          </div>

          {/* Trust indicators */}
          <div className="mt-12 flex flex-wrap items-center justify-center gap-6 text-sm text-muted-foreground font-source-sans">
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-sustain-primary" />
              <span>100% Legal Migration</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-sustain-primary" />
              <span>1000+ Applications</span>
            </div>
            <div className="flex items-center gap-2">
              <CheckCircle className="w-4 h-4 text-sustain-primary" />
              <span>Professional Training</span>
            </div>
          </div>
        </div>
      </section>

      {/* About SUSTAIN */}
      <section id="about" className="py-20 lg:py-28 px-4 sm:px-6 lg:px-8 border-t border-border bg-card/50">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mb-4 font-montserrat">
              What is SUSTAIN?
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto font-source-sans">
              Scaling Up STEM Talent from Africa in Europe
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 lg:gap-16 items-center mb-16">
            <div className="space-y-8">
              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-lg bg-sustain-primary/20 flex items-center justify-center flex-shrink-0">
                    <Target className="w-6 h-6 text-sustain-primary" />
                  </div>
                  <div>
                    <h3 className="text-xl sm:text-2xl font-bold text-foreground mb-2 font-montserrat">Our Mission</h3>
                    <p className="text-muted-foreground font-source-sans leading-relaxed">
                      To establish a replicable model for skilled migration between Nigeria and the EU, equipping young Nigerian STEM graduates with training, cultural preparation, and employment placement into Germany and Ireland, supporting long-term integration and professional success.
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-lg bg-sustain-secondary/20 flex items-center justify-center flex-shrink-0">
                    <Globe className="w-6 h-6 text-sustain-secondary" />
                  </div>
                  <div>
                    <h3 className="text-xl sm:text-2xl font-bold text-foreground mb-2 font-montserrat">Our Vision</h3>
                    <p className="text-muted-foreground font-source-sans leading-relaxed">
                      Building ethical, legal, and sustainable pathways for Nigeria's skilled STEM workforce to thrive in global markets while contributing back home through knowledge transfer, remittances, and stronger transcontinental partnerships.
                    </p>
                  </div>
                </div>
              </div>

              <div className="pt-4">
                <Link to="/auth/select">
                  <Button size="lg" variant="outline" className="border-sustain-secondary text-sustain-secondary hover:bg-sustain-secondary/10 font-montserrat">
                    Explore Opportunities
                    <ArrowRight className="w-4 h-4 ml-2" />
                  </Button>
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Card className="p-6 border-border hover:border-sustain-primary/50 transition-all duration-300 hover:shadow-lg">
                <div className="w-12 h-12 rounded-lg bg-sustain-primary/20 flex items-center justify-center mb-4">
                  <Globe className="w-6 h-6 text-sustain-primary" />
                </div>
                <h4 className="font-bold text-foreground mb-2 font-montserrat">Global Reach</h4>
                <p className="text-sm text-muted-foreground font-source-sans">Nigeria, Germany, Ireland & expanding across EU Talent Partnership countries</p>
              </Card>

              <Card className="p-6 border-border hover:border-sustain-secondary/50 transition-all duration-300 hover:shadow-lg">
                <div className="w-12 h-12 rounded-lg bg-sustain-secondary/20 flex items-center justify-center mb-4">
                  <GraduationCap className="w-6 h-6 text-sustain-secondary" />
                </div>
                <h4 className="font-bold text-foreground mb-2 font-montserrat">Training Excellence</h4>
                <p className="text-sm text-muted-foreground font-source-sans">Comprehensive pre-departure training via Seefar Academy LMS platform</p>
              </Card>

              <Card className="p-6 border-border hover:border-sustain-accent/50 transition-all duration-300 hover:shadow-lg">
                <div className="w-12 h-12 rounded-lg bg-sustain-accent/20 flex items-center justify-center mb-4">
                  <Briefcase className="w-6 h-6 text-sustain-accent" />
                </div>
                <h4 className="font-bold text-foreground mb-2 font-montserrat">Career Matching</h4>
                <p className="text-sm text-muted-foreground font-source-sans">Talent Management Agencies facilitate employer matching in EU</p>
              </Card>

              <Card className="p-6 border-border hover:border-sustain-primary/50 transition-all duration-300 hover:shadow-lg">
                <div className="w-12 h-12 rounded-lg bg-sustain-primary/20 flex items-center justify-center mb-4">
                  <Shield className="w-6 h-6 text-sustain-primary" />
                </div>
                <h4 className="font-bold text-foreground mb-2 font-montserrat">Legal & Ethical</h4>
                <p className="text-sm text-muted-foreground font-source-sans">100% legal migration pathways with 1+ year employment contracts</p>
              </Card>
            </div>
          </div>

          {/* About Seefar */}
          <div className="bg-background rounded-2xl border border-border p-8 lg:p-12">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-sustain-accent/10 border border-sustain-accent/20 mb-4">
                  <Heart className="w-3 h-3 text-sustain-accent" />
                  <span className="text-xs font-medium text-sustain-accent font-source-sans">Implemented By</span>
                </div>
                <h3 className="text-2xl sm:text-3xl font-bold text-foreground mb-4 font-montserrat">Seefar Foundation</h3>
                <p className="text-muted-foreground font-source-sans leading-relaxed mb-6">
                  Seefar is a social enterprise with a mission to transform the lives of vulnerable people. For over 10 years, we've been delivering impactful migration, reintegration, and social inclusion programs across 35+ countries, combining technology, psychology, and behavior change to build better futures.
                </p>
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <CheckCircle className="w-5 h-5 text-sustain-primary flex-shrink-0" />
                    <span className="text-sm text-muted-foreground font-source-sans">10+ years working on migration in Nigeria</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <CheckCircle className="w-5 h-5 text-sustain-primary flex-shrink-0" />
                    <span className="text-sm text-muted-foreground font-source-sans">Expertise in strategic communications & counseling</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <CheckCircle className="w-5 h-5 text-sustain-primary flex-shrink-0" />
                    <span className="text-sm text-muted-foreground font-source-sans">Partners with EU, UK, Netherlands, and Germany</span>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-card rounded-lg p-6 border border-border">
                  <div className="text-3xl font-bold text-sustain-primary mb-2 font-montserrat">35+</div>
                  <div className="text-sm text-muted-foreground font-source-sans">Countries Served</div>
                </div>
                <div className="bg-card rounded-lg p-6 border border-border">
                  <div className="text-3xl font-bold text-sustain-secondary mb-2 font-montserrat">100+</div>
                  <div className="text-sm text-muted-foreground font-source-sans">Projects Delivered</div>
                </div>
                <div className="bg-card rounded-lg p-6 border border-border">
                  <div className="text-3xl font-bold text-sustain-accent mb-2 font-montserrat">25+</div>
                  <div className="text-sm text-muted-foreground font-source-sans">Nationalities in Team</div>
                </div>
                <div className="bg-card rounded-lg p-6 border border-border">
                  <div className="text-3xl font-bold text-sustain-primary mb-2 font-montserrat">10+</div>
                  <div className="text-sm text-muted-foreground font-source-sans">Years Experience</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20 lg:py-28 px-4 sm:px-6 lg:px-8 bg-background">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mb-4 font-montserrat">
              Your Journey to Europe
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto font-source-sans">
              A structured 5-phase process from application to placement
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6 mb-16">
            {[
              { 
                step: 1, 
                title: 'Register', 
                desc: 'Submit your online application and express interest',
                icon: Users,
                detail: 'Self-register and meet minimum criteria for STEM professionals aged 18-34'
              },
              { 
                step: 2, 
                title: 'Screen', 
                desc: 'Automated screening & document verification',
                icon: CheckCircle,
                detail: 'Qualifications, CVs, and employment history authentication'
              },
              { 
                step: 3, 
                title: 'Train', 
                desc: 'Pre-departure training & cultural orientation',
                icon: GraduationCap,
                detail: 'Soft skills, language assessment, and Seefar Academy LMS modules'
              },
              { 
                step: 4, 
                title: 'Match', 
                desc: 'Employer matching via Talent Management Agencies',
                icon: Briefcase,
                detail: 'Connect with STEM employers in Germany and Ireland'
              },
              { 
                step: 5, 
                title: 'Deploy', 
                desc: 'Placement with ongoing integration support',
                icon: Globe,
                detail: '1+ year employment contracts with continuous mentorship'
              },
            ].map((item, i) => {
              const Icon = item.icon
              return (
                <div key={i} className="relative group">
                  <div className="bg-card rounded-xl p-6 border border-border hover:border-sustain-primary/50 transition-all duration-300 hover:shadow-xl h-full">
                    <div className="flex items-center justify-between mb-4">
                      <div className="w-12 h-12 rounded-full bg-sustain-primary text-white font-bold flex items-center justify-center font-montserrat text-lg shadow-lg">
                        {item.step}
                      </div>
                      <Icon className="w-6 h-6 text-sustain-primary/60" />
                    </div>
                    <h3 className="font-bold text-foreground mb-2 text-lg font-montserrat">{item.title}</h3>
                    <p className="text-sm text-muted-foreground font-source-sans mb-3">{item.desc}</p>
                    <p className="text-xs text-muted-foreground/80 font-source-sans italic">{item.detail}</p>
                  </div>
                  {i < 4 && (
                    <div className="hidden lg:block absolute top-12 -right-3 w-6 h-0.5 bg-gradient-to-r from-sustain-primary to-transparent" />
                  )}
                </div>
              )
            })}
          </div>

          {/* Current Status */}
          <div className="bg-card rounded-2xl border border-sustain-primary/20 p-8 lg:p-12 text-center">
            <h3 className="text-2xl sm:text-3xl font-bold text-foreground mb-4 font-montserrat">Programme Timeline</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-3xl mx-auto">
              <div>
                <div className="text-sm text-muted-foreground mb-2 font-source-sans">Launch Date</div>
                <div className="text-xl font-bold text-foreground font-montserrat">September 2024</div>
              </div>
              <div className="border-x border-border">
                <div className="text-sm text-muted-foreground mb-2 font-source-sans">Current Status</div>
                <div className="text-xl font-bold text-sustain-primary font-montserrat">510 Screened</div>
              </div>
              <div>
                <div className="text-sm text-muted-foreground mb-2 font-source-sans">Target Completion</div>
                <div className="text-xl font-bold text-foreground font-montserrat">May 2027</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Eligibility Criteria */}
      <section id="eligibility" className="py-20 lg:py-28 px-4 sm:px-6 lg:px-8 bg-card/50 border-y border-border">
        <div className="max-w-5xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mb-4 font-montserrat">
              Eligibility Requirements
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto font-source-sans">
              Who can apply for the SUSTAIN programme?
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {[
              {
                icon: MapPin,
                title: 'Residency',
                requirement: 'Must be a resident of Nigeria',
                color: 'sustain-primary'
              },
              {
                icon: Users,
                title: 'Age Range',
                requirement: '18-34 years old',
                color: 'sustain-secondary'
              },
              {
                icon: GraduationCap,
                title: 'Education',
                requirement: 'STEM degree or qualification',
                color: 'sustain-accent'
              },
              {
                icon: Briefcase,
                title: 'Experience',
                requirement: 'Minimum 2 years relevant work experience in STEM fields',
                color: 'sustain-primary'
              }
            ].map((item, i) => {
              const Icon = item.icon
              return (
                <Card key={i} className="p-6 border-border hover:border-sustain-primary/50 transition-all duration-300 hover:shadow-lg">
                  <div className={`w-12 h-12 rounded-lg bg-${item.color}/20 flex items-center justify-center mb-4`}>
                    <Icon className={`w-6 h-6 text-${item.color}`} />
                  </div>
                  <h3 className="font-bold text-foreground mb-2 text-lg font-montserrat">{item.title}</h3>
                  <p className="text-muted-foreground font-source-sans">{item.requirement}</p>
                </Card>
              )
            })}
          </div>

          <div className="mt-12 bg-background rounded-xl border border-border p-8 text-center">
            <p className="text-muted-foreground mb-6 font-source-sans">
              Meeting these criteria? Take the first step toward your European career today.
            </p>
            <Link to="/auth/select">
              <Button size="lg" className="bg-sustain-primary hover:bg-sustain-primary/90 font-montserrat">
                Check Your Eligibility
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* Impact & Metrics */}
      <section id="impact" className="py-20 lg:py-28 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mb-4 font-montserrat">
              Impact & Reach
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto font-source-sans">
              Creating mutual benefits across continents
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-16">
            {[
              { metric: '1000+', label: 'Applications Received', icon: TrendingUp, color: 'primary' },
              { metric: '510', label: 'Candidates Screened', icon: CheckCircle, color: 'secondary' },
              { metric: '240+', label: 'Target Placements', icon: Briefcase, color: 'accent' },
              { metric: '100%', label: 'Legal Migration', icon: Shield, color: 'primary' },
            ].map((item, i) => {
              const Icon = item.icon
              return (
                <Card key={i} className="p-8 border-border text-center hover:border-sustain-primary/50 transition-all duration-300 hover:shadow-xl group">
                  <Icon className={`w-10 h-10 text-sustain-${item.color} mx-auto mb-4 group-hover:scale-110 transition-transform duration-300`} />
                  <p className="text-4xl font-bold text-foreground mb-2 font-montserrat">{item.metric}</p>
                  <p className="text-sm text-muted-foreground font-source-sans">{item.label}</p>
                </Card>
              )
            })}
          </div>

          {/* Triple Win Partnership */}
          <div className="bg-gradient-to-br from-sustain-primary/10 via-sustain-secondary/10 to-sustain-accent/10 rounded-2xl p-8 lg:p-12 border border-sustain-primary/20">
            <h3 className="text-2xl sm:text-3xl font-bold text-foreground mb-8 text-center font-montserrat">
              A Triple-Win Partnership
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              <div className="text-center">
                <div className="w-16 h-16 rounded-full bg-sustain-primary/20 flex items-center justify-center mx-auto mb-4">
                  <Globe className="w-8 h-8 text-sustain-primary" />
                </div>
                <h4 className="font-bold text-foreground mb-2 font-montserrat">For Europe</h4>
                <p className="text-sm text-muted-foreground font-source-sans">Access to skilled STEM professionals addressing the 2 million worker shortage in EU science and engineering sectors</p>
              </div>
              <div className="text-center">
                <div className="w-16 h-16 rounded-full bg-sustain-secondary/20 flex items-center justify-center mx-auto mb-4">
                  <MapPin className="w-8 h-8 text-sustain-secondary" />
                </div>
                <h4 className="font-bold text-foreground mb-2 font-montserrat">For Nigeria</h4>
                <p className="text-sm text-muted-foreground font-source-sans">Knowledge transfer, increased remittances, stronger diaspora networks, and enhanced trade connections</p>
              </div>
              <div className="text-center">
                <div className="w-16 h-16 rounded-full bg-sustain-accent/20 flex items-center justify-center mx-auto mb-4">
                  <Users className="w-8 h-8 text-sustain-accent" />
                </div>
                <h4 className="font-bold text-foreground mb-2 font-montserrat">For Participants</h4>
                <p className="text-sm text-muted-foreground font-source-sans">International career advancement, skills development, valuable experience, and potential to drive inclusive growth</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why It Matters */}
      <section className="py-20 lg:py-28 px-4 sm:px-6 lg:px-8 bg-card/50 border-y border-border">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-foreground mb-4 font-montserrat">
              Why SUSTAIN Matters
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto font-source-sans">
              Addressing critical gaps while creating opportunities
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {[
              {
                icon: Globe,
                title: 'Bridging Global STEM Gaps',
                description: 'Nearly half of European businesses face difficulties recruiting STEM talent. The EU needs 2 million additional science and engineering professionals. Nigeria has talented graduates seeking global opportunities.',
              },
              {
                icon: TrendingUp,
                title: 'Sustainable Economic Growth',
                description: 'Creating mutually beneficial partnerships for European employers and Nigerian professionals, strengthening economic ties between continents through legal migration pathways.',
              },
              {
                icon: BookOpen,
                title: 'Comprehensive Skills Development',
                description: 'Pre-departure training programs via Seefar Academy LMS, including soft skills, cultural orientation, language assessment, and career guidance preparing candidates for international success.',
              },
              {
                icon: Heart,
                title: 'Long-term Integration & Support',
                description: 'Beyond placement, continuous mentorship and integration support ensuring professional success, community integration, and knowledge transfer back to Nigeria.',
              },
            ].map((item, i) => {
              const Icon = item.icon
              return (
                <Card key={i} className="p-8 border-border hover:border-sustain-primary/50 transition-all duration-300 hover:shadow-xl group">
                  <Icon className="w-10 h-10 text-sustain-secondary mb-4 group-hover:scale-110 transition-transform duration-300" />
                  <h3 className="font-bold text-foreground mb-3 text-xl font-montserrat">{item.title}</h3>
                  <p className="text-muted-foreground font-source-sans leading-relaxed">{item.description}</p>
                </Card>
              )
            })}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 lg:py-28 px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-sustain-primary via-sustain-secondary to-sustain-accent relative overflow-hidden">
        <div className="absolute inset-0 bg-black/20"></div>
        <div className="max-w-3xl mx-auto text-center relative z-10">
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-bold text-white mb-6 font-montserrat">
            Ready to Begin Your Global Journey?
          </h2>
          <p className="text-lg text-white/90 mb-10 font-source-sans leading-relaxed">
            Join the 1000+ Nigerian STEM professionals who have expressed interest in advancing their careers in Europe. Applications are open now for this EU-funded opportunity.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link to="/auth/select">
              <Button size="lg" className="bg-white text-sustain-primary hover:bg-white/90 font-montserrat text-base shadow-2xl hover:shadow-3xl transition-all duration-300">
                Apply Now 
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </Link>
            <Button size="lg" variant="outline" className="border-2 border-white text-white hover:bg-white/10 font-montserrat text-base">
              Download Info Pack
            </Button>
          </div>
          <p className="mt-8 text-sm text-white/80 font-source-sans">
            Applications close when target placements are filled • Fully funded by the European Union
          </p>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border py-16 px-4 sm:px-6 lg:px-8 bg-card">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 mb-12">
            <div className="lg:col-span-1">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-12 h-12 rounded-lg gradient-sustain-blue-green flex items-center justify-center">
                  <img src="/sustain.png" width={48} height={48} alt='SUSTAIN Logo' />
                </div>
                <div>
                  <div className="text-lg font-bold text-foreground font-montserrat">SUSTAIN</div>
                  <div className="text-xs text-muted-foreground font-source-sans">Powered by Seefar</div>
                </div>
              </div>
              <p className="text-sm text-muted-foreground font-source-sans mb-4">
                Scaling Up STEM Talent from Africa in Europe. An EU-funded initiative by Seefar Foundation.
              </p>
              <div className="flex items-center gap-2 text-xs text-muted-foreground font-source-sans">
                <Shield className="w-4 h-4" />
                <span>EU Migration Partnership Facility</span>
              </div>
            </div>
            
            <div>
              <h4 className="font-bold text-foreground mb-4 font-montserrat">Programme</h4>
              <ul className="space-y-3 text-sm">
                <li><a href="#about" className="text-muted-foreground hover:text-sustain-primary transition-colors font-source-sans">About SUSTAIN</a></li>
                <li><a href="#how-it-works" className="text-muted-foreground hover:text-sustain-primary transition-colors font-source-sans">How It Works</a></li>
                <li><a href="#impact" className="text-muted-foreground hover:text-sustain-primary transition-colors font-source-sans">Impact</a></li>
                <li><a href="#eligibility" className="text-muted-foreground hover:text-sustain-primary transition-colors font-source-sans">Eligibility</a></li>
              </ul>
            </div>
            
            <div>
              <h4 className="font-bold text-foreground mb-4 font-montserrat">For Users</h4>
              <ul className="space-y-3 text-sm">
                <li><Link to="/candidate/signup" className="text-muted-foreground hover:text-sustain-primary transition-colors font-source-sans">Candidate Portal</Link></li>
                <li><Link to="/recruiter/signup" className="text-muted-foreground hover:text-sustain-primary transition-colors font-source-sans">Employer Portal</Link></li>
                <li><Link to="/jobs" className="text-muted-foreground hover:text-sustain-primary transition-colors font-source-sans">Browse Jobs</Link></li>
                <li><Link to="/auth/select" className="text-muted-foreground hover:text-sustain-primary transition-colors font-source-sans">Get Started</Link></li>
              </ul>
            </div>
            
            <div>
              <h4 className="font-bold text-foreground mb-4 font-montserrat">Contact</h4>
              <ul className="space-y-3 text-sm">
                <li className="text-muted-foreground font-source-sans">support@sustaineu.org</li>
                <li className="text-muted-foreground font-source-sans">Abuja, Nigeria</li>
                <li className="text-muted-foreground font-source-sans">Brussels, Belgium</li>
                <li>
                  <a href="https://www.linkedin.com/company/sustain-scaling-up-stem-talent-from-africa-in-europe" target="_blank" rel="noopener noreferrer" className="text-sustain-primary hover:text-sustain-primary/80 transition-colors font-source-sans">
                    Follow on LinkedIn
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-border pt-8">
            <div className="flex flex-col md:flex-row justify-between items-center gap-4">
              <p className="text-sm text-muted-foreground font-source-sans text-center md:text-left">
                &copy; 2024-2027 SUSTAIN. Implemented by Seefar Foundation. Co-funded by the European Union through ICMPD's Migration Partnership Facility.
              </p>
              <div className="flex items-center gap-6 text-xs text-muted-foreground font-source-sans">
                <a href="#" className="hover:text-foreground transition-colors">Privacy Policy</a>
                <a href="#" className="hover:text-foreground transition-colors">Terms of Use</a>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
