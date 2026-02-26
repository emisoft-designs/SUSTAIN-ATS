import * as React from "react"
import { motion } from "motion/react"
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "../../components/ui/card"
import { Button } from "../../components/ui/button"
import { IconFileText, IconUpload, IconDownload, IconTrash, IconFileDescription, IconX } from "@tabler/icons-react"
import { Badge } from "../../components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "../../components/ui/dialog"
import { Input } from "../../components/ui/input"
import { Label } from "../../components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select"
import { toast } from "sonner"

const mockDocuments = [
  {
    id: "1",
    name: "John_Adeyemi_CV_2024.pdf",
    type: "CV",
    size: "1.2 MB",
    date: "2024-02-10",
    isPrimary: true,
  },
  {
    id: "2",
    name: "Cover_Letter_Senior_Engineer.pdf",
    type: "Cover Letter",
    size: "800 KB",
    date: "2024-02-12",
    isPrimary: false,
  },
  {
    id: "3",
    name: "Degree_Certificate.pdf",
    type: "Certificate",
    size: "2.5 MB",
    date: "2024-01-20",
    isPrimary: false,
  },
]

export default function DocumentsPage() {
  const [isUploadOpen, setIsUploadOpen] = React.useState(false)

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault()
    toast.success("Document uploaded successfully")
    setIsUploadOpen(false)
  }

  return (
    <motion.div
      className="space-y-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-2xl font-bold tracking-tight">Documents</h2>
          <p className="text-muted-foreground">
            Manage your CVs, cover letters, and other important documents.
          </p>
        </div>
        
        <Dialog open={isUploadOpen} onOpenChange={setIsUploadOpen}>
          <DialogTrigger asChild>
            <Button className="bg-sustain-primary hover:bg-sustain-primary/90 w-full sm:w-auto">
              <IconUpload className="w-4 h-4 mr-2" />
              Upload New
            </Button>
          </DialogTrigger>
          <DialogContent className="sm:max-w-[425px]">
            <form onSubmit={handleUpload}>
              <DialogHeader>
                <DialogTitle>Upload Document</DialogTitle>
                <DialogDescription>
                  Add a new document to your profile. Recruiters will be able to view these.
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-4 py-4">
                <div className="grid gap-2">
                  <Label htmlFor="name">Document Name</Label>
                  <Input id="name" placeholder="e.g. My_Updated_CV.pdf" required />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="type">Document Type</Label>
                  <Select required>
                    <SelectTrigger>
                      <SelectValue placeholder="Select type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cv">CV / Resume</SelectItem>
                      <SelectItem value="cover-letter">Cover Letter</SelectItem>
                      <SelectItem value="certificate">Certificate</SelectItem>
                      <SelectItem value="portfolio">Portfolio</SelectItem>
                      <SelectItem value="other">Other</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid gap-2">
                  <Label htmlFor="file">File</Label>
                  <Input id="file" type="file" required className="cursor-pointer" />
                </div>
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setIsUploadOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" className="bg-sustain-primary hover:bg-sustain-primary/90">
                  Upload
                </Button>
              </DialogFooter>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 md:gap-6">
        {mockDocuments.map((doc) => (
          <Card key={doc.id} className="hover:shadow-md transition-shadow flex flex-col">
            <CardHeader className="flex flex-row items-start justify-between pb-2">
              <div className="p-2 rounded-lg bg-sustain-primary/10">
                <IconFileText className="w-6 h-6 text-sustain-primary" />
              </div>
              {doc.isPrimary && (
                <Badge variant="secondary" className="bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400">
                  Primary
                </Badge>
              )}
            </CardHeader>
            <CardContent className="flex-1">
              <CardTitle className="text-base truncate mb-1" title={doc.name}>{doc.name}</CardTitle>
              <CardDescription className="flex items-center gap-2">
                <IconFileDescription className="w-3 h-3" />
                {doc.type} • {doc.size}
              </CardDescription>
              <p className="text-xs text-muted-foreground mt-4">
                Uploaded on {new Date(doc.date).toLocaleDateString()}
              </p>
            </CardContent>
            <CardFooter className="flex gap-2 pt-4 border-t mt-auto">
              <Button 
                variant="ghost" 
                size="sm" 
                className="flex-1"
                onClick={() => toast.info(`Downloading ${doc.name}...`)}
              >
                <IconDownload className="w-4 h-4 mr-2" />
                Download
              </Button>
              <Button 
                variant="ghost" 
                size="sm" 
                className="text-red-600 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/30"
                onClick={() => toast.error(`Deleted ${doc.name}`)}
              >
                <IconTrash className="w-4 h-4" />
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>

      <Card className="border-dashed border-2 bg-muted/30 cursor-pointer hover:bg-muted/50 transition-colors" onClick={() => setIsUploadOpen(true)}>
        <CardContent className="flex flex-col items-center justify-center py-10">
          <div className="p-4 rounded-full bg-background mb-4">
            <IconUpload className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold text-center">Drag and drop your files here</h3>
          <p className="text-sm text-muted-foreground mb-6 text-center">
            Support for PDF, DOCX, and PNG (Max 10MB)
          </p>
          <Button variant="outline">Browse Files</Button>
        </CardContent>
      </Card>
    </motion.div>
  )
}
