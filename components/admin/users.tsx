"use client"

import * as React from "react"
import { motion, AnimatePresence } from "framer-motion"
import { toast } from "sonner"
import {
  Users,
  UserCheck,
  UserX,
  Shield,
  Search,
  Plus,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Pin,
  PinOff,
  Trash2,
  Mail,
  MessageSquare,
  UserCog,
  AlertTriangle,
  Eye,
  X,
  Check,
  Loader2,
  Activity,
} from "lucide-react"

import {
  useAdminUsers,
  useAdminUser,
  useAdminCreateUser,
  useAdminUpdateUser,
  useAdminHardDeleteUser,
  useAdminSuspendUser,
  useAdminActivateUser,
  useAdminChangeUserRole,
  useSendUserEmail,
  useSendUserMessage,
  useAdminUserNotes,
  useCreateAdminNote,
  useDeleteAdminNote,
  useToggleNotePin,
} from "@/hooks"

import type { AuthUser, UserRole } from "@/types/auth.types"
import type { PaginatedResponse } from "@/types/common.types"

import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { Separator } from "@/components/ui/separator"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog"
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog"
import {
  Avatar,
  AvatarImage,
  AvatarFallback,
} from "@/components/ui/avatar"
import {
  Tabs,
  TabsList,
  TabsTrigger,
  TabsContent,
} from "@/components/ui/tabs"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Card } from "@/components/ui/card"

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

interface AdminNote {
  id: string
  author: { full_name: string }
  resource_type: string
  resource_id: string
  content: string
  is_pinned: boolean
  created_at: string
}

interface AdminUserFilters {
  role?: string
  is_active?: boolean
  search?: string
  department?: string
  page?: number
}

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const ROLES: UserRole[] = [
  "candidate",
  "recruiter",
  "interviewer",
  "admin",
  "super_admin",
  "board",
]

const ROLE_COLORS: Record<UserRole, string> = {
  candidate: "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-300",
  recruiter: "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-300",
  interviewer: "bg-teal-100 text-teal-800 dark:bg-teal-900/30 dark:text-teal-300",
  admin: "bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-300",
  super_admin: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300",
  board: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300",
}

const PRIORITY_OPTIONS = ["low", "normal", "high", "urgent"] as const
type Priority = (typeof PRIORITY_OPTIONS)[number]

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

function getInitials(user: AuthUser): string {
  return `${user.first_name?.[0] ?? ""}${user.last_name?.[0] ?? ""}`.toUpperCase()
}

function formatDate(dateStr?: string | null): string {
  if (!dateStr) return "Never"
  try {
    return new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    }).format(new Date(dateStr))
  } catch {
    return "Invalid date"
  }
}

function formatDateTime(dateStr?: string | null): string {
  if (!dateStr) return "Never"
  try {
    return new Intl.DateTimeFormat("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(dateStr))
  } catch {
    return "Invalid date"
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────────

function RoleBadge({ role }: { role: UserRole }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${ROLE_COLORS[role]}`}
    >
      {role.replace("_", " ")}
    </span>
  )
}

function StatusBadge({ isActive }: { isActive: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
        isActive
          ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300"
          : "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300"
      }`}
    >
      <span
        className={`size-1.5 rounded-full ${
          isActive ? "bg-emerald-500" : "bg-red-500"
        }`}
      />
      {isActive ? "Active" : "Suspended"}
    </span>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Stats Row
// ─────────────────────────────────────────────────────────────────────────────

interface StatsRowProps {
  data: PaginatedResponse<AuthUser> | undefined
  isLoading: boolean
}

function StatsRow({ data, isLoading }: StatsRowProps) {
  const users = data?.results ?? []

  const stats = React.useMemo(() => {
    return {
      total: data?.count ?? 0,
      active: users.filter((u) => u.is_active).length,
      suspended: users.filter((u) => !u.is_active).length,
      admins: users.filter((u) => u.role === "admin" || u.role === "super_admin").length,
    }
  }, [data, users])

  const cards = [
    { label: "Total Users", value: stats.total, icon: Users, color: "text-blue-600 dark:text-blue-400" },
    { label: "Active", value: stats.active, icon: UserCheck, color: "text-emerald-600 dark:text-emerald-400" },
    { label: "Suspended", value: stats.suspended, icon: UserX, color: "text-red-600 dark:text-red-400" },
    { label: "Admins", value: stats.admins, icon: Shield, color: "text-amber-600 dark:text-amber-400" },
  ]

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon
        return (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
          >
            <Card className="flex items-center gap-3 p-4">
              <div className={`rounded-lg bg-muted p-2 ${card.color}`}>
                <Icon className="size-4" />
              </div>
              <div>
                {isLoading ? (
                  <Skeleton className="h-6 w-10" />
                ) : (
                  <p className="text-xl font-bold">{card.value}</p>
                )}
                <p className="text-xs text-muted-foreground">{card.label}</p>
              </div>
            </Card>
          </motion.div>
        )
      })}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Create User Dialog
// ─────────────────────────────────────────────────────────────────────────────

interface CreateUserDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

function CreateUserDialog({ open, onOpenChange }: CreateUserDialogProps) {
  const createUser = useAdminCreateUser()

  const [form, setForm] = React.useState({
    first_name: "",
    last_name: "",
    email: "",
    password: "",
    role: "candidate" as UserRole,
  })

  const handleChange = (field: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
  }

  const isValid = form.first_name && form.last_name && form.email && form.password && form.role

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!isValid) return

    createUser.mutate(form, {
      onSuccess: () => {
        toast.success("User created successfully")
        onOpenChange(false)
        setForm({ first_name: "", last_name: "", email: "", password: "", role: "candidate" })
      },
      onError: (err: unknown) => {
        const message = err instanceof Error ? err.message : "Failed to create user"
        toast.error(message)
      },
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Create User</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="create-first-name">First Name</Label>
              <Input
                id="create-first-name"
                value={form.first_name}
                onChange={(e) => handleChange("first_name", e.target.value)}
                placeholder="John"
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="create-last-name">Last Name</Label>
              <Input
                id="create-last-name"
                value={form.last_name}
                onChange={(e) => handleChange("last_name", e.target.value)}
                placeholder="Doe"
                required
              />
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="create-email">Email</Label>
            <Input
              id="create-email"
              type="email"
              value={form.email}
              onChange={(e) => handleChange("email", e.target.value)}
              placeholder="john@example.com"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="create-password">Password</Label>
            <Input
              id="create-password"
              type="password"
              value={form.password}
              onChange={(e) => handleChange("password", e.target.value)}
              placeholder="••••••••"
              required
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="create-role">Role</Label>
            <Select value={form.role} onValueChange={(v) => handleChange("role", v)}>
              <SelectTrigger id="create-role" className="w-full">
                <SelectValue placeholder="Select role" />
              </SelectTrigger>
              <SelectContent>
                <SelectGroup>
                  {ROLES.filter((r) => r !== "board").map((role) => (
                    <SelectItem key={role} value={role}>
                      {role.replace("_", " ")}
                    </SelectItem>
                  ))}
                </SelectGroup>
              </SelectContent>
            </Select>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="outline">
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={!isValid || createUser.isPending}>
              {createUser.isPending && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
              Create User
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Hard Delete Confirm Dialog
// ─────────────────────────────────────────────────────────────────────────────

interface HardDeleteDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: AuthUser
  onConfirm: () => void
  isPending: boolean
}

function HardDeleteDialog({ open, onOpenChange, user, onConfirm, isPending }: HardDeleteDialogProps) {
  const [confirmEmail, setConfirmEmail] = React.useState("")
  const canDelete = confirmEmail === user.email

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Hard Delete User</AlertDialogTitle>
          <AlertDialogDescription>
            This action is <strong>irreversible</strong>. The user will be permanently deleted from
            all systems. Type the user&apos;s email address to confirm.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex flex-col gap-1.5 py-2">
          <Label htmlFor="confirm-email">Type &quot;{user.email}&quot; to confirm</Label>
          <Input
            id="confirm-email"
            value={confirmEmail}
            onChange={(e) => setConfirmEmail(e.target.value)}
            placeholder={user.email}
          />
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            variant="destructive"
            disabled={!canDelete || isPending}
            onClick={(e) => {
              e.preventDefault()
              onConfirm()
            }}
          >
            {isPending && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
            Delete Permanently
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Profile Tab
// ─────────────────────────────────────────────────────────────────────────────

interface ProfileTabProps {
  user: AuthUser
}

function ProfileTab({ user }: ProfileTabProps) {
  const updateUser = useAdminUpdateUser()
  const [isEditing, setIsEditing] = React.useState(false)
  const [form, setForm] = React.useState({
    first_name: user.first_name,
    last_name: user.last_name,
    email: user.email,
    phone_number: user.phone_number ?? "",
    department: user.department ?? "",
    role: user.role,
  })

  React.useEffect(() => {
    setForm({
      first_name: user.first_name,
      last_name: user.last_name,
      email: user.email,
      phone_number: user.phone_number ?? "",
      department: user.department ?? "",
      role: user.role,
    })
  }, [user])

  const handleSave = () => {
    updateUser.mutate(
      { id: user.id, data: form },
      {
        onSuccess: () => {
          toast.success("User updated successfully")
          setIsEditing(false)
        },
        onError: (err: unknown) => {
          const message = err instanceof Error ? err.message : "Failed to update user"
          toast.error(message)
        },
      }
    )
  }

  const field = (
    label: string,
    id: string,
    value: string,
    onChange: (v: string) => void,
    type = "text"
  ) => (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        type={type}
        value={value}
        disabled={!isEditing}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )

  return (
    <div className="flex flex-col gap-4 p-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">Profile Information</h3>
        <Button
          variant="ghost"
          size="icon-sm"
          onClick={() => {
            if (isEditing) {
              setForm({
                first_name: user.first_name,
                last_name: user.last_name,
                email: user.email,
                phone_number: user.phone_number ?? "",
                department: user.department ?? "",
                role: user.role,
              })
            }
            setIsEditing(!isEditing)
          }}
        >
          {isEditing ? <X className="size-4" /> : <Pencil className="size-4" />}
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {field("First Name", "pf-first", form.first_name, (v) => setForm((p) => ({ ...p, first_name: v })))}
        {field("Last Name", "pf-last", form.last_name, (v) => setForm((p) => ({ ...p, last_name: v })))}
      </div>

      {field("Email", "pf-email", form.email, (v) => setForm((p) => ({ ...p, email: v })), "email")}
      {field("Phone", "pf-phone", form.phone_number, (v) => setForm((p) => ({ ...p, phone_number: v })), "tel")}
      {field("Department", "pf-dept", form.department, (v) => setForm((p) => ({ ...p, department: v })))}

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="pf-role">Role</Label>
        <Select
          value={form.role}
          disabled={!isEditing}
          onValueChange={(v) => setForm((p) => ({ ...p, role: v as UserRole }))}
        >
          <SelectTrigger id="pf-role" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {ROLES.map((role) => (
                <SelectItem key={role} value={role}>
                  {role.replace("_", " ")}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>

      {isEditing && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex justify-end gap-2"
        >
          <Button variant="outline" onClick={() => setIsEditing(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={updateUser.isPending}>
            {updateUser.isPending && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
            Save Changes
          </Button>
        </motion.div>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Actions Tab
// ─────────────────────────────────────────────────────────────────────────────

interface ActionsTabProps {
  user: AuthUser
  onDeleted: () => void
}

function ActionsTab({ user, onDeleted }: ActionsTabProps) {
  const suspendUser = useAdminSuspendUser()
  const activateUser = useAdminActivateUser()
  const changeRole = useAdminChangeUserRole()
  const sendEmail = useSendUserEmail()
  const sendMessage = useSendUserMessage()
  const hardDelete = useAdminHardDeleteUser()

  const [deleteOpen, setDeleteOpen] = React.useState(false)

  const [roleForm, setRoleForm] = React.useState({ role: user.role as string, reason: "" })
  const [emailForm, setEmailForm] = React.useState({ subject: "", body: "" })
  const [msgForm, setMsgForm] = React.useState({ subject: "", content: "", priority: "normal" as Priority })

  const handleToggleStatus = () => {
    if (user.is_active) {
      suspendUser.mutate(user.id, {
        onSuccess: () => toast.success("User suspended"),
        onError: (err: unknown) => toast.error(err instanceof Error ? err.message : "Failed to suspend user"),
      })
    } else {
      activateUser.mutate(user.id, {
        onSuccess: () => toast.success("User activated"),
        onError: (err: unknown) => toast.error(err instanceof Error ? err.message : "Failed to activate user"),
      })
    }
  }

  const handleChangeRole = () => {
    changeRole.mutate(
      { id: user.id, payload: { role: roleForm.role as UserRole, reason: roleForm.reason || undefined } },
      {
        onSuccess: () => {
          toast.success("Role updated successfully")
          setRoleForm((p) => ({ ...p, reason: "" }))
        },
        onError: (err: unknown) => toast.error(err instanceof Error ? err.message : "Failed to change role"),
      }
    )
  }

  const handleSendEmail = () => {
    sendEmail.mutate(
      { id: user.id, payload: { subject: emailForm.subject, body: emailForm.body } },
      {
        onSuccess: () => {
          toast.success("Email sent successfully")
          setEmailForm({ subject: "", body: "" })
        },
        onError: (err: unknown) => toast.error(err instanceof Error ? err.message : "Failed to send email"),
      }
    )
  }

  const handleSendMessage = () => {
    sendMessage.mutate(
      { id: user.id, payload: { subject: msgForm.subject, content: msgForm.content, priority: msgForm.priority } },
      {
        onSuccess: () => {
          toast.success("Message sent successfully")
          setMsgForm({ subject: "", content: "", priority: "normal" })
        },
        onError: (err: unknown) => toast.error(err instanceof Error ? err.message : "Failed to send message"),
      }
    )
  }

  const handleHardDelete = () => {
    hardDelete.mutate(user.id, {
      onSuccess: () => {
        toast.success("User permanently deleted")
        setDeleteOpen(false)
        onDeleted()
      },
      onError: (err: unknown) => toast.error(err instanceof Error ? err.message : "Failed to delete user"),
    })
  }

  return (
    <div className="flex flex-col gap-5 p-4">
      {/* Suspend / Activate */}
      <section className="flex flex-col gap-2">
        <h3 className="text-sm font-medium">Account Status</h3>
        <p className="text-xs text-muted-foreground">
          Currently: <StatusBadge isActive={user.is_active} />
        </p>
        <Button
          variant={user.is_active ? "destructive" : "outline"}
          className="w-fit"
          disabled={suspendUser.isPending || activateUser.isPending}
          onClick={handleToggleStatus}
        >
          {(suspendUser.isPending || activateUser.isPending) && (
            <Loader2 className="mr-1.5 size-3.5 animate-spin" />
          )}
          {user.is_active ? "Suspend User" : "Activate User"}
        </Button>
      </section>

      <Separator />

      {/* Change Role */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <UserCog className="size-4 text-muted-foreground" />
          <h3 className="text-sm font-medium">Change Role</h3>
        </div>
        <Select value={roleForm.role} onValueChange={(v) => setRoleForm((p) => ({ ...p, role: v }))}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Select role" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {ROLES.map((role) => (
                <SelectItem key={role} value={role}>
                  {role.replace("_", " ")}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Textarea
          placeholder="Reason for role change (optional)"
          value={roleForm.reason}
          onChange={(e) => setRoleForm((p) => ({ ...p, reason: e.target.value }))}
          className="min-h-20"
        />
        <Button
          variant="outline"
          className="w-fit"
          onClick={handleChangeRole}
          disabled={changeRole.isPending || roleForm.role === user.role}
        >
          {changeRole.isPending && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
          Change Role
        </Button>
      </section>

      <Separator />

      {/* Send Email */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Mail className="size-4 text-muted-foreground" />
          <h3 className="text-sm font-medium">Send Email</h3>
        </div>
        <Input
          placeholder="Subject"
          value={emailForm.subject}
          onChange={(e) => setEmailForm((p) => ({ ...p, subject: e.target.value }))}
        />
        <Textarea
          placeholder="Email body..."
          value={emailForm.body}
          onChange={(e) => setEmailForm((p) => ({ ...p, body: e.target.value }))}
          className="min-h-24"
        />
        <Button
          variant="outline"
          className="w-fit"
          onClick={handleSendEmail}
          disabled={sendEmail.isPending || !emailForm.subject || !emailForm.body}
        >
          {sendEmail.isPending && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
          Send Email
        </Button>
      </section>

      <Separator />

      {/* Send In-App Message */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="size-4 text-muted-foreground" />
          <h3 className="text-sm font-medium">Send In-App Message</h3>
        </div>
        <Input
          placeholder="Subject"
          value={msgForm.subject}
          onChange={(e) => setMsgForm((p) => ({ ...p, subject: e.target.value }))}
        />
        <Textarea
          placeholder="Message content..."
          value={msgForm.content}
          onChange={(e) => setMsgForm((p) => ({ ...p, content: e.target.value }))}
          className="min-h-24"
        />
        <Select
          value={msgForm.priority}
          onValueChange={(v) => setMsgForm((p) => ({ ...p, priority: v as Priority }))}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Priority" />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {PRIORITY_OPTIONS.map((p) => (
                <SelectItem key={p} value={p}>
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Button
          variant="outline"
          className="w-fit"
          onClick={handleSendMessage}
          disabled={sendMessage.isPending || !msgForm.subject || !msgForm.content}
        >
          {sendMessage.isPending && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
          Send Message
        </Button>
      </section>

      <Separator />

      {/* Danger Zone */}
      <section className="flex flex-col gap-3 rounded-lg border border-destructive/40 bg-destructive/5 p-4">
        <div className="flex items-center gap-2">
          <AlertTriangle className="size-4 text-destructive" />
          <h3 className="text-sm font-medium text-destructive">Danger Zone</h3>
          <Badge variant="destructive" className="ml-1 text-[10px]">
            super_admin only
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground">
          Permanently delete this user from the database and all associated storage. This cannot be undone.
        </p>
        <Button
          variant="destructive"
          className="w-fit"
          onClick={() => setDeleteOpen(true)}
        >
          <Trash2 className="mr-1.5 size-3.5" />
          Hard Delete User
        </Button>
      </section>

      <HardDeleteDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        user={user}
        onConfirm={handleHardDelete}
        isPending={hardDelete.isPending}
      />
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Notes Tab
// ─────────────────────────────────────────────────────────────────────────────

interface NotesTabProps {
  userId: string
}

function NotesTab({ userId }: NotesTabProps) {
  const { data: notes, isLoading } = useAdminUserNotes(userId)
  const createNote = useCreateAdminNote()
  const deleteNote = useDeleteAdminNote()
  const togglePin = useToggleNotePin()

  const [newContent, setNewContent] = React.useState("")

  const sortedNotes = React.useMemo(() => {
    if (!notes) return []
    return [...(notes as AdminNote[])].sort((a, b) => {
      if (a.is_pinned && !b.is_pinned) return -1
      if (!a.is_pinned && b.is_pinned) return 1
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    })
  }, [notes])

  const handleAddNote = () => {
    if (!newContent.trim()) return
    createNote.mutate(
      { resource_type: "user", resource_id: userId, content: newContent.trim() },
      {
        onSuccess: () => {
          toast.success("Note added")
          setNewContent("")
        },
        onError: (err: unknown) => toast.error(err instanceof Error ? err.message : "Failed to add note"),
      }
    )
  }

  const handleDeleteNote = (id: string) => {
    deleteNote.mutate(id, {
      onSuccess: () => toast.success("Note deleted"),
      onError: (err: unknown) => toast.error(err instanceof Error ? err.message : "Failed to delete note"),
    })
  }

  const handleTogglePin = (id: string, isPinned: boolean) => {
    togglePin.mutate(id, {
      onSuccess: () => toast.success(isPinned ? "Note unpinned" : "Note pinned"),
      onError: (err: unknown) => toast.error(err instanceof Error ? err.message : "Failed to toggle pin"),
    })
  }

  return (
    <div className="flex flex-col gap-4 p-4">
      {/* Add Note */}
      <div className="flex flex-col gap-2">
        <Label>Add Note</Label>
        <Textarea
          placeholder="Write a note about this user..."
          value={newContent}
          onChange={(e) => setNewContent(e.target.value)}
          className="min-h-20"
        />
        <Button
          variant="outline"
          className="w-fit"
          onClick={handleAddNote}
          disabled={createNote.isPending || !newContent.trim()}
        >
          {createNote.isPending && <Loader2 className="mr-1.5 size-3.5 animate-spin" />}
          Add Note
        </Button>
      </div>

      <Separator />

      {/* Notes List */}
      {isLoading ? (
        <div className="flex flex-col gap-2">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : sortedNotes.length === 0 ? (
        <div className="flex flex-col items-center gap-2 py-8 text-center text-muted-foreground">
          <MessageSquare className="size-8 opacity-40" />
          <p className="text-sm">No notes yet</p>
        </div>
      ) : (
        <AnimatePresence initial={false}>
          <div className="flex flex-col gap-2">
            {sortedNotes.map((note) => (
              <motion.div
                key={note.id}
                layout
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                className={`rounded-lg border p-3 ${
                  note.is_pinned
                    ? "border-amber-300 bg-amber-50 dark:border-amber-800/60 dark:bg-amber-950/20"
                    : "border-border bg-muted/30"
                }`}
              >
                <div className="mb-1.5 flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-medium">{note.author.full_name}</span>
                    <span className="ml-2 text-xs text-muted-foreground">
                      {formatDateTime(note.created_at)}
                    </span>
                    {note.is_pinned && (
                      <span className="ml-2 text-xs font-medium text-amber-600 dark:text-amber-400">
                        Pinned
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleTogglePin(note.id, note.is_pinned)}
                      disabled={togglePin.isPending}
                      title={note.is_pinned ? "Unpin" : "Pin"}
                    >
                      {note.is_pinned ? (
                        <PinOff className="size-3.5 text-amber-600" />
                      ) : (
                        <Pin className="size-3.5" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => handleDeleteNote(note.id)}
                      disabled={deleteNote.isPending}
                      title="Delete note"
                    >
                      <Trash2 className="size-3.5 text-destructive" />
                    </Button>
                  </div>
                </div>
                <p className="text-sm text-foreground/80">{note.content}</p>
              </motion.div>
            ))}
          </div>
        </AnimatePresence>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Activity Tab
// ─────────────────────────────────────────────────────────────────────────────

function ActivityTab({ user }: { user: AuthUser }) {
  return (
    <div className="flex flex-col gap-4 p-4">
      <Card className="p-4">
        <div className="mb-3 flex items-center gap-2">
          <Activity className="size-4 text-muted-foreground" />
          <h3 className="text-sm font-medium">User Activity & Login History</h3>
        </div>
        <p className="mb-4 text-xs text-muted-foreground">
          Activity data is sourced from audit logs.
        </p>
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between rounded-md bg-muted/50 p-3">
            <span className="text-xs text-muted-foreground">Date Joined</span>
            <span className="text-sm font-medium">{formatDate(user.created_at)}</span>
          </div>
          <div className="flex items-center justify-between rounded-md bg-muted/50 p-3">
            <span className="text-xs text-muted-foreground">Account Status</span>
            <StatusBadge isActive={user.is_active} />
          </div>
          <div className="flex items-center justify-between rounded-md bg-muted/50 p-3">
            <span className="text-xs text-muted-foreground">Email Verified</span>
            <span className="inline-flex items-center gap-1 text-sm">
              {user.is_verified ? (
                <>
                  <Check className="size-3.5 text-emerald-600" />
                  <span className="text-emerald-600">Verified</span>
                </>
              ) : (
                <>
                  <X className="size-3.5 text-red-500" />
                  <span className="text-red-500">Not verified</span>
                </>
              )}
            </span>
          </div>
          {user.is_pending_deletion && (
            <div className="flex items-center justify-between rounded-md border border-destructive/40 bg-destructive/5 p-3">
              <span className="text-xs text-muted-foreground">Pending Deletion</span>
              <span className="text-sm font-medium text-destructive">
                {user.deletion_scheduled_at ? formatDate(user.deletion_scheduled_at) : "Scheduled"}
              </span>
            </div>
          )}
        </div>
      </Card>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// User Detail Sheet
// ─────────────────────────────────────────────────────────────────────────────

interface UserDetailSheetProps {
  userId: string | null
  onClose: () => void
}

function UserDetailSheet({ userId, onClose }: UserDetailSheetProps) {
  const { data: user, isLoading } = useAdminUser(userId ?? "")

  const isOpen = !!userId

  return (
    <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        className="w-full overflow-y-auto sm:max-w-[600px]"
        showCloseButton
      >
        {isLoading || !user ? (
          <div className="flex flex-col gap-4 p-4">
            <div className="flex items-center gap-4">
              <Skeleton className="size-16 rounded-full" />
              <div className="flex flex-col gap-2">
                <Skeleton className="h-5 w-36" />
                <Skeleton className="h-4 w-48" />
              </div>
            </div>
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        ) : (
          <>
            {/* Sheet Header */}
            <SheetHeader className="border-b pb-4">
              <div className="flex items-start gap-4">
                <Avatar className="size-16 text-lg" size="lg">
                  {user.avatar_url && <AvatarImage src={user.avatar_url} alt={user.full_name} />}
                  <AvatarFallback>{getInitials(user)}</AvatarFallback>
                </Avatar>
                <div className="flex flex-1 flex-col gap-1">
                  <SheetTitle className="text-lg">{user.full_name}</SheetTitle>
                  <p className="text-sm text-muted-foreground">{user.email}</p>
                  <div className="mt-1 flex items-center gap-2">
                    <RoleBadge role={user.role} />
                    <StatusBadge isActive={user.is_active} />
                  </div>
                </div>
              </div>
            </SheetHeader>

            {/* Tabs */}
            <Tabs defaultValue="profile" className="flex-1">
              <TabsList className="mx-4 mt-3 w-[calc(100%-2rem)]">
                <TabsTrigger value="profile">Profile</TabsTrigger>
                <TabsTrigger value="actions">Actions</TabsTrigger>
                <TabsTrigger value="notes">Notes</TabsTrigger>
                <TabsTrigger value="activity">Activity</TabsTrigger>
              </TabsList>

              <TabsContent value="profile">
                <ProfileTab user={user} />
              </TabsContent>

              <TabsContent value="actions">
                <ActionsTab user={user} onDeleted={onClose} />
              </TabsContent>

              <TabsContent value="notes">
                <NotesTab userId={user.id} />
              </TabsContent>

              <TabsContent value="activity">
                <ActivityTab user={user} />
              </TabsContent>
            </Tabs>
          </>
        )}
      </SheetContent>
    </Sheet>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Filter Bar
// ─────────────────────────────────────────────────────────────────────────────

interface FilterBarProps {
  filters: AdminUserFilters
  onFiltersChange: (filters: AdminUserFilters) => void
}

function FilterBar({ filters, onFiltersChange }: FilterBarProps) {
  const hasActiveFilters = filters.search || filters.role || filters.is_active !== undefined

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-[220px] flex-1">
        <Search className="absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Search by name or email..."
          className="pl-8"
          value={filters.search ?? ""}
          onChange={(e) => onFiltersChange({ ...filters, search: e.target.value || undefined, page: 1 })}
        />
      </div>

      <Select
        value={filters.role ?? "all"}
        onValueChange={(v) =>
          onFiltersChange({ ...filters, role: v === "all" ? undefined : v, page: 1 })
        }
      >
        <SelectTrigger className="w-[160px]">
          <SelectValue placeholder="All Roles" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value="all">All Roles</SelectItem>
            {ROLES.map((role) => (
              <SelectItem key={role} value={role}>
                {role.replace("_", " ")}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>

      <Select
        value={
          filters.is_active === undefined ? "all" : filters.is_active ? "active" : "suspended"
        }
        onValueChange={(v) =>
          onFiltersChange({
            ...filters,
            is_active: v === "all" ? undefined : v === "active",
            page: 1,
          })
        }
      >
        <SelectTrigger className="w-[140px]">
          <SelectValue placeholder="All Status" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            <SelectItem value="all">All Status</SelectItem>
            <SelectItem value="active">Active</SelectItem>
            <SelectItem value="suspended">Suspended</SelectItem>
          </SelectGroup>
        </SelectContent>
      </Select>

      {hasActiveFilters && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onFiltersChange({ page: 1 })}
          className="gap-1.5"
        >
          <X className="size-3.5" />
          Clear Filters
        </Button>
      )}
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Users Table
// ─────────────────────────────────────────────────────────────────────────────

interface UsersTableProps {
  data: PaginatedResponse<AuthUser> | undefined
  isLoading: boolean
  onViewUser: (id: string) => void
  page: number
  onPageChange: (page: number) => void
}

const PAGE_SIZE = 20

function UsersTable({ data, isLoading, onViewUser, page, onPageChange }: UsersTableProps) {
  const users = data?.results ?? []
  const totalCount = data?.count ?? 0
  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE))

  if (isLoading) {
    return (
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead>User</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Joined</TableHead>
              <TableHead>Last Login</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {Array.from({ length: 6 }).map((_, i) => (
              <TableRow key={i}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Skeleton className="size-8 rounded-full" />
                    <div className="flex flex-col gap-1">
                      <Skeleton className="h-4 w-28" />
                      <Skeleton className="h-3 w-36" />
                    </div>
                  </div>
                </TableCell>
                <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                <TableCell><Skeleton className="h-5 w-16" /></TableCell>
                <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                <TableCell><Skeleton className="h-4 w-20" /></TableCell>
                <TableCell><Skeleton className="h-7 w-14" /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    )
  }

  if (users.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed py-16 text-center text-muted-foreground">
        <Users className="size-10 opacity-30" />
        <div>
          <p className="font-medium">No users found</p>
          <p className="text-xs">Try adjusting your filters or search query</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader className="sticky top-0 z-10 bg-muted">
            <TableRow>
              <TableHead className="w-[260px]">User</TableHead>
              <TableHead className="w-[120px]">Role</TableHead>
              <TableHead className="w-[100px]">Status</TableHead>
              <TableHead className="w-[110px]">Joined</TableHead>
              <TableHead className="w-[120px]">Last Login</TableHead>
              <TableHead className="w-[80px]" />
            </TableRow>
          </TableHeader>
          <TableBody>
            <AnimatePresence initial={false}>
              {users.map((user, idx) => (
                <motion.tr
                  key={user.id}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx * 0.02 }}
                  className="border-b transition-colors hover:bg-muted/50"
                >
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <Avatar size="default">
                        {user.avatar_url && <AvatarImage src={user.avatar_url} alt={user.full_name} />}
                        <AvatarFallback className="text-xs">{getInitials(user)}</AvatarFallback>
                      </Avatar>
                      <div>
                        <p className="text-sm font-medium leading-tight">{user.full_name}</p>
                        <p className="text-xs text-muted-foreground">{user.email}</p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <RoleBadge role={user.role} />
                  </TableCell>
                  <TableCell>
                    <StatusBadge isActive={user.is_active} />
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {formatDate(user.created_at)}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {user.updated_at ? formatDate(user.updated_at) : "Never"}
                  </TableCell>
                  <TableCell>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onViewUser(user.id)}
                      className="gap-1.5"
                    >
                      <Eye className="size-3.5" />
                      View
                    </Button>
                  </TableCell>
                </motion.tr>
              ))}
            </AnimatePresence>
          </TableBody>
        </Table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between px-1">
        <p className="text-xs text-muted-foreground">
          Showing {users.length} of {totalCount} users
        </p>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            className="size-8"
            onClick={() => onPageChange(page - 1)}
            disabled={page <= 1}
          >
            <ChevronLeft className="size-4" />
          </Button>
          <span className="min-w-[80px] text-center text-xs text-muted-foreground">
            Page {page} of {totalPages}
          </span>
          <Button
            variant="outline"
            size="icon"
            className="size-8"
            onClick={() => onPageChange(page + 1)}
            disabled={page >= totalPages}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Page Component
// ─────────────────────────────────────────────────────────────────────────────

export default function AdminUsersPage() {
  const [filters, setFilters] = React.useState<AdminUserFilters>({ page: 1 })
  const [selectedUserId, setSelectedUserId] = React.useState<string | null>(null)
  const [createOpen, setCreateOpen] = React.useState(false)

  // Debounce search
  const [debouncedFilters, setDebouncedFilters] = React.useState(filters)
  React.useEffect(() => {
    const timer = setTimeout(() => setDebouncedFilters(filters), 300)
    return () => clearTimeout(timer)
  }, [filters])

  const { data, isLoading, isError } = useAdminUsers({
    ...debouncedFilters,
    page: filters.page,
  })

  React.useEffect(() => {
    if (isError) {
      toast.error("Failed to load users")
    }
  }, [isError])

  const handleFiltersChange = (newFilters: AdminUserFilters) => {
    setFilters(newFilters)
  }

  const handlePageChange = (page: number) => {
    setFilters((prev) => ({ ...prev, page }))
  }

  return (
    <div className="flex flex-col gap-6 px-4 py-6 lg:px-6">
      {/* Page Header */}
      <motion.div
        initial={{ opacity: 0, y: -8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="flex items-start justify-between"
      >
        <div>
          <h1 className="text-2xl font-bold tracking-tight">User Management</h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Manage all platform users
          </p>
        </div>
        <Button onClick={() => setCreateOpen(true)} className="gap-2">
          <Plus className="size-4" />
          Create User
        </Button>
      </motion.div>

      {/* Stats Row */}
      <StatsRow data={data} isLoading={isLoading} />

      {/* Filter Bar */}
      <motion.div
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, delay: 0.05 }}
      >
        <FilterBar filters={filters} onFiltersChange={handleFiltersChange} />
      </motion.div>

      {/* Users Table */}
      <motion.div
        initial={{ opacity: 0, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, delay: 0.1 }}
      >
        <UsersTable
          data={data}
          isLoading={isLoading}
          onViewUser={setSelectedUserId}
          page={filters.page ?? 1}
          onPageChange={handlePageChange}
        />
      </motion.div>

      {/* Dialogs & Sheets */}
      <CreateUserDialog open={createOpen} onOpenChange={setCreateOpen} />

      <UserDetailSheet
        userId={selectedUserId}
        onClose={() => setSelectedUserId(null)}
      />
    </div>
  )
}
