import * as React from "react"
import { motion } from "motion/react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../../components/ui/card"
import { Label } from "../../components/ui/label"
import { Input } from "../../components/ui/input"
import { Button } from "../../components/ui/button"
import { useAuth } from "../../context/AuthContext"
import { Avatar, AvatarFallback, AvatarImage } from "../../components/ui/avatar"
import { Separator } from "../../components/ui/separator"
import { Switch } from "../../components/ui/switch"
import { Textarea } from "../../components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select"
import { IconBrandGithub, IconBrandLinkedin, IconBrandTwitter, IconWorld, IconPlus, IconTrash, IconDownload, IconEdit, IconCheck, IconBrandWhatsapp, IconFileText, IconCertificate, IconSchool, IconBriefcase, IconLanguage, IconSparkles } from "@tabler/icons-react"
import { toast } from "sonner"

export default function SettingsPage() {
  const { user } = useAuth()
  const [isEditing, setIsEditing] = React.useState(false)

  const handleSave = () => {
    setIsEditing(false)
    toast.success("Profile saved successfully!")
  }

  const handleDownloadPDF = () => {
    toast.info("AI ATS CV Generator is harmonizing your profile... Generating PDF.")
  }

  return (
    <motion.div
      className="max-w-5xl mx-auto space-y-8 pb-12"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Job Applicant Profile</h1>
          <p className="text-muted-foreground">Detailed application form for ATS compliance.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button 
            variant={isEditing ? "default" : "outline"} 
            onClick={() => isEditing ? handleSave() : setIsEditing(true)}
            className={isEditing ? "bg-green-600 hover:bg-green-700" : ""}
          >
            {isEditing ? (
              <><IconCheck className="w-4 h-4 mr-2" /> Save Profile</>
            ) : (
              <><IconEdit className="w-4 h-4 mr-2" /> Edit Profile</>
            )}
          </Button>
          <Button variant="outline" onClick={handleDownloadPDF}>
            <IconDownload className="w-4 h-4 mr-2" />
            Download ATS CV
          </Button>
        </div>
      </div>

      {/* AI ATS Harmonizer Banner */}
      <Card className="bg-gradient-to-r from-sustain-primary/10 to-sustain-secondary/10 border-sustain-primary/20">
        <CardContent className="py-4 flex items-center gap-4">
          <div className="p-2 rounded-full bg-sustain-primary/20">
            <IconSparkles className="w-5 h-5 text-sustain-primary" />
          </div>
          <div className="flex-1">
            <p className="text-sm font-medium">AI ATS CV Generator Active</p>
            <p className="text-xs text-muted-foreground">Your profile data is automatically harmonized with your uploaded CV to ensure 100% ATS compliance.</p>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column - Personal Info & Socials */}
        <div className="lg:col-span-1 space-y-8">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Personal Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex flex-col items-center gap-4">
                <Avatar className="h-32 w-32 border-4 border-muted">
                  <AvatarImage src={user?.avatar} />
                  <AvatarFallback className="text-4xl bg-sustain-primary text-white">
                    {user?.name?.charAt(0)}
                  </AvatarFallback>
                </Avatar>
                {isEditing && (
                  <Button variant="outline" size="sm">Change Photo</Button>
                )}
              </div>
              
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Full Name</Label>
                  <Input id="name" defaultValue={user?.name} disabled={!isEditing} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">Email</Label>
                  <Input id="email" defaultValue={user?.email} disabled />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="phone">Phone Number</Label>
                  <Input id="phone" defaultValue="+234 801 234 5678" disabled={!isEditing} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="address">Address</Label>
                  <Textarea id="address" defaultValue="123 Tech Avenue, Lagos, Nigeria" disabled={!isEditing} className="resize-none" />
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Social Handles</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="relative">
                <IconBrandLinkedin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input className="pl-9" placeholder="LinkedIn" defaultValue="linkedin.com/in/johnadeyemi" disabled={!isEditing} />
              </div>
              <div className="relative">
                <IconBrandGithub className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input className="pl-9" placeholder="GitHub" defaultValue="github.com/johnadeyemi" disabled={!isEditing} />
              </div>
              <div className="relative">
                <IconBrandWhatsapp className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input className="pl-9" placeholder="WhatsApp" defaultValue="+2348012345678" disabled={!isEditing} />
              </div>
              <div className="relative">
                <IconBrandTwitter className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input className="pl-9" placeholder="Twitter" disabled={!isEditing} />
              </div>
              <div className="relative">
                <IconWorld className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input className="pl-9" placeholder="Portfolio" defaultValue="johnadeyemi.dev" disabled={!isEditing} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Languages</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <IconLanguage className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-medium">English</span>
                  </div>
                  <Select defaultValue="native" disabled={!isEditing}>
                    <SelectTrigger className="w-[140px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="native">Native</SelectItem>
                      <SelectItem value="fluent">Fluent (C2)</SelectItem>
                      <SelectItem value="advanced">Advanced (C1)</SelectItem>
                      <SelectItem value="intermediate">Intermediate (B2)</SelectItem>
                      <SelectItem value="basic">Basic (A1/A2)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <IconLanguage className="w-4 h-4 text-muted-foreground" />
                    <span className="text-sm font-medium">German</span>
                  </div>
                  <Select defaultValue="intermediate" disabled={!isEditing}>
                    <SelectTrigger className="w-[140px]">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="native">Native</SelectItem>
                      <SelectItem value="fluent">Fluent (C2)</SelectItem>
                      <SelectItem value="advanced">Advanced (C1)</SelectItem>
                      <SelectItem value="intermediate">Intermediate (B2)</SelectItem>
                      <SelectItem value="basic">Basic (A1/A2)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column - Experience, Education, Docs */}
        <div className="lg:col-span-2 space-y-8">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Professional Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <Textarea 
                placeholder="Write a compelling summary of your professional background..." 
                className="h-32"
                disabled={!isEditing}
                defaultValue="Experienced software engineer with 5+ years of experience in building scalable web applications using React, Node.js, and Python. Passionate about clean code and architectural patterns."
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Work Experience</CardTitle>
              {isEditing && (
                <Button variant="ghost" size="sm" className="text-sustain-primary">
                  <IconPlus className="w-4 h-4 mr-1" /> Add Experience
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-8">
              <div className="relative pl-6 border-l-2 border-muted space-y-4">
                <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-sustain-primary" />
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <Input className="font-bold h-7 p-0 border-none bg-transparent focus-visible:ring-0" defaultValue="Senior Software Engineer" disabled={!isEditing} />
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <IconBriefcase className="w-3 h-3" />
                      <Input className="h-6 p-0 border-none bg-transparent focus-visible:ring-0 w-auto inline-block" defaultValue="TechCorp GmbH" disabled={!isEditing} />
                      <span>•</span>
                      <Input className="h-6 p-0 border-none bg-transparent focus-visible:ring-0 w-auto inline-block" defaultValue="2021 - Present" disabled={!isEditing} />
                    </div>
                  </div>
                  {isEditing && <Button variant="ghost" size="icon" className="text-red-500 h-8 w-8"><IconTrash className="w-4 h-4" /></Button>}
                </div>
                <Textarea 
                  className="text-sm text-muted-foreground min-h-[80px] border-none bg-transparent focus-visible:ring-0 p-0 resize-none" 
                  defaultValue="Leading the development of a microservices-based ATS platform. Improved system performance by 40% through optimized database queries and caching strategies. Managed a team of 5 developers."
                  disabled={!isEditing}
                />
              </div>
              
              <div className="relative pl-6 border-l-2 border-muted space-y-4">
                <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-muted" />
                <div className="flex items-start justify-between">
                  <div className="space-y-1">
                    <Input className="font-bold h-7 p-0 border-none bg-transparent focus-visible:ring-0" defaultValue="Full Stack Developer" disabled={!isEditing} />
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <IconBriefcase className="w-3 h-3" />
                      <Input className="h-6 p-0 border-none bg-transparent focus-visible:ring-0 w-auto inline-block" defaultValue="InnovateTech" disabled={!isEditing} />
                      <span>•</span>
                      <Input className="h-6 p-0 border-none bg-transparent focus-visible:ring-0 w-auto inline-block" defaultValue="2018 - 2021" disabled={!isEditing} />
                    </div>
                  </div>
                  {isEditing && <Button variant="ghost" size="icon" className="text-red-500 h-8 w-8"><IconTrash className="w-4 h-4" /></Button>}
                </div>
                <Textarea 
                  className="text-sm text-muted-foreground min-h-[80px] border-none bg-transparent focus-visible:ring-0 p-0 resize-none" 
                  defaultValue="Developed and maintained various client projects using React and Node.js. Collaborated with designers to implement responsive UI components. Integrated third-party APIs for payment processing."
                  disabled={!isEditing}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Education</CardTitle>
              {isEditing && (
                <Button variant="ghost" size="sm" className="text-sustain-primary">
                  <IconPlus className="w-4 h-4 mr-1" /> Add Education
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3 flex-1">
                  <div className="p-2 rounded bg-muted shrink-0">
                    <IconSchool className="w-5 h-5 text-muted-foreground" />
                  </div>
                  <div className="flex-1 space-y-1">
                    <Input className="font-bold h-7 p-0 border-none bg-transparent focus-visible:ring-0" defaultValue="B.Sc. Computer Science" disabled={!isEditing} />
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Input className="h-6 p-0 border-none bg-transparent focus-visible:ring-0 w-auto inline-block" defaultValue="University of Lagos" disabled={!isEditing} />
                      <span>•</span>
                      <Input className="h-6 p-0 border-none bg-transparent focus-visible:ring-0 w-auto inline-block" defaultValue="2014 - 2018" disabled={!isEditing} />
                    </div>
                  </div>
                </div>
                {isEditing && <Button variant="ghost" size="icon" className="text-red-500 h-8 w-8"><IconTrash className="w-4 h-4" /></Button>}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-lg">Certifications</CardTitle>
              {isEditing && (
                <Button variant="ghost" size="sm" className="text-sustain-primary">
                  <IconPlus className="w-4 h-4 mr-1" /> Add
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex items-center gap-3">
                  <IconCertificate className="w-5 h-5 text-amber-500" />
                  <div>
                    <p className="text-sm font-medium">AWS Certified Solutions Architect</p>
                    <p className="text-xs text-muted-foreground">Issued 2023</p>
                  </div>
                </div>
                {isEditing && <Button variant="ghost" size="icon" className="text-red-500"><IconTrash className="w-4 h-4" /></Button>}
              </div>
              <div className="flex items-center justify-between p-3 border rounded-lg">
                <div className="flex items-center gap-3">
                  <IconCertificate className="w-5 h-5 text-amber-500" />
                  <div>
                    <p className="text-sm font-medium">Google Professional Cloud Developer</p>
                    <p className="text-xs text-muted-foreground">Issued 2022</p>
                  </div>
                </div>
                {isEditing && <Button variant="ghost" size="icon" className="text-red-500"><IconTrash className="w-4 h-4" /></Button>}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Application Documents</CardTitle>
              <CardDescription>Upload your latest documents for harmonization.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 border-2 border-dashed rounded-lg flex flex-col items-center justify-center gap-2 hover:bg-muted/50 transition-colors cursor-pointer">
                  <IconFileText className="w-8 h-8 text-muted-foreground" />
                  <p className="text-xs font-medium">Upload CV / Resume</p>
                  <p className="text-[10px] text-muted-foreground">PDF, DOCX (Max 5MB)</p>
                </div>
                <div className="p-4 border-2 border-dashed rounded-lg flex flex-col items-center justify-center gap-2 hover:bg-muted/50 transition-colors cursor-pointer">
                  <IconCertificate className="w-8 h-8 text-muted-foreground" />
                  <p className="text-xs font-medium">Upload Certifications</p>
                  <p className="text-[10px] text-muted-foreground">PDF, JPG (Max 5MB)</p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Additional Statements</CardTitle>
              <CardDescription>Optional statements or cover letter snippets.</CardDescription>
            </CardHeader>
            <CardContent>
              <Textarea 
                placeholder="Any additional information you'd like to share with recruiters..." 
                className="h-24"
                disabled={!isEditing}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </motion.div>
  )
}
