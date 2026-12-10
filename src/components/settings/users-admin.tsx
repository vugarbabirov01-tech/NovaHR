"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { useTranslations } from "next-intl"
import { KeyRound, LogOut, Loader2, Plus, Power, ShieldPlus, X } from "lucide-react"

import {
  assignRoleAction,
  createUserAction,
  forceLogoutAction,
  resetPasswordAction,
  revokeRoleAction,
  setUserActiveAction,
  type UserAdminResult,
} from "@/app/[locale]/(app)/settings/users/actions"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { toast } from "@/components/ui/toast"
import { ROLE_DEFINITIONS } from "@/lib/auth/role-permission-matrix"
import { ROLE_SCOPE_KIND } from "@/lib/auth/user-admin-rules"
import type { UserRow } from "@/lib/auth/user-admin-service"

interface Option {
  id: string
  name: string
}

interface Props {
  users: UserRow[]
  currentUserId: string
  branches: Option[]
  companies: Option[]
}

const SELECT_CLASS = "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
const ROLE_KEYS = Object.keys(ROLE_DEFINITIONS) as (keyof typeof ROLE_DEFINITIONS)[]

/** Role + scope pickers shared by "new user" and "add role". */
function RolePicker({
  roleKey,
  scopeId,
  onChange,
  branches,
  companies,
}: {
  roleKey: string
  scopeId: string
  onChange: (next: { roleKey: string; scopeId: string }) => void
  branches: Option[]
  companies: Option[]
}) {
  const t = useTranslations("Users")
  const kind = ROLE_SCOPE_KIND[roleKey as keyof typeof ROLE_SCOPE_KIND]
  const scopeOptions = kind === "BRANCH" ? branches : kind === "COMPANY" ? companies : []

  return (
    <>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="user-role">{t("role")}</Label>
        <select id="user-role" className={SELECT_CLASS} value={roleKey} onChange={(e) => onChange({ roleKey: e.target.value, scopeId: "" })}>
          {ROLE_KEYS.map((key) => (
            <option key={key} value={key}>
              {ROLE_DEFINITIONS[key].name}
            </option>
          ))}
        </select>
      </div>
      {kind !== "GLOBAL" ? (
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="user-scope">{kind === "BRANCH" ? t("scopeBranch") : t("scopeCompany")}</Label>
          <select id="user-scope" className={SELECT_CLASS} value={scopeId} onChange={(e) => onChange({ roleKey, scopeId: e.target.value })} required>
            <option value="">{t("choose")}</option>
            {scopeOptions.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}
    </>
  )
}

export function UsersAdmin({ users, currentUserId, branches, companies }: Props) {
  const t = useTranslations("Users")
  const tCommon = useTranslations("Common")
  const router = useRouter()
  const [pending, startTransition] = useTransition()

  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState({ fullName: "", email: "", roleKey: "TABELCI", scopeId: "" })
  const [formError, setFormError] = useState<string | null>(null)

  const [roleTarget, setRoleTarget] = useState<UserRow | null>(null)
  const [roleForm, setRoleForm] = useState({ roleKey: "TABELCI", scopeId: "" })
  const [roleError, setRoleError] = useState<string | null>(null)

  const [revealed, setRevealed] = useState<{ email: string; password: string } | null>(null)

  const errorText = (code?: string) => t(`errors.${code && ["invalidInput", "emailTaken", "notFound", "selfAction", "lastSuperAdmin", "invalidScope"].includes(code) ? code : "unknown"}`)

  function run(action: () => Promise<UserAdminResult>, onDone: (result: UserAdminResult) => void) {
    startTransition(async () => {
      const result = await action()
      if (!result.success) {
        toast.error(errorText(result.error))
        return
      }
      onDone(result)
      router.refresh()
    })
  }

  function submitCreate() {
    setFormError(null)
    startTransition(async () => {
      const result = await createUserAction({ ...form, scopeId: form.scopeId || null })
      if (!result.success) return setFormError(errorText(result.error))
      setCreateOpen(false)
      setRevealed({ email: form.email.trim().toLowerCase(), password: result.temporaryPassword ?? "" })
      setForm({ fullName: "", email: "", roleKey: "TABELCI", scopeId: "" })
      router.refresh()
    })
  }

  function submitRole() {
    if (!roleTarget) return
    setRoleError(null)
    startTransition(async () => {
      const result = await assignRoleAction(roleTarget.id, roleForm.roleKey, roleForm.scopeId || null)
      if (!result.success) return setRoleError(errorText(result.error))
      setRoleTarget(null)
      router.refresh()
    })
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex justify-end">
        <Button size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="size-3.5" strokeWidth={1.75} />
          {t("newUser")}
        </Button>
      </div>

      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("colUser")}</TableHead>
            <TableHead>{t("colRoles")}</TableHead>
            <TableHead>{t("colStatus")}</TableHead>
            <TableHead>{t("colLastLogin")}</TableHead>
            <TableHead className="text-right">{t("colActions")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {users.map((user) => (
            <TableRow key={user.id} className={user.active ? undefined : "opacity-60"}>
              <TableCell>
                <div className="font-medium">{user.fullName}</div>
                <div className="text-xs text-muted-foreground">{user.email}</div>
              </TableCell>
              <TableCell>
                <div className="flex flex-wrap gap-1.5">
                  {user.roles.map((role) => (
                    <Badge key={role.assignmentId} variant="secondary" className="gap-1">
                      {role.roleName}
                      {role.scopeName ? ` · ${role.scopeName}` : ""}
                      <button
                        type="button"
                        aria-label={t("revokeRole")}
                        className="rounded hover:text-destructive"
                        disabled={pending}
                        onClick={() => {
                          if (window.confirm(t("confirmRevoke", { role: role.roleName, user: user.fullName }))) {
                            run(() => revokeRoleAction(role.assignmentId), () => toast.success(t("roleRevoked")))
                          }
                        }}
                      >
                        <X className="size-3" />
                      </button>
                    </Badge>
                  ))}
                  {user.roles.length === 0 ? <span className="text-xs text-muted-foreground">{t("noRoles")}</span> : null}
                </div>
              </TableCell>
              <TableCell>
                <div className="flex flex-col gap-1">
                  <Badge variant={user.active ? "default" : "outline"}>{user.active ? t("active") : t("inactive")}</Badge>
                  {user.mustChangePassword ? <span className="text-xs text-muted-foreground">{t("mustChange")}</span> : null}
                </div>
              </TableCell>
              <TableCell className="text-sm text-muted-foreground">
                {user.lastLoginAt ? new Date(user.lastLoginAt).toLocaleString() : t("never")}
              </TableCell>
              <TableCell>
                <div className="flex justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    title={t("addRole")}
                    aria-label={t("addRole")}
                    onClick={() => {
                      setRoleError(null)
                      setRoleForm({ roleKey: "TABELCI", scopeId: "" })
                      setRoleTarget(user)
                    }}
                  >
                    <ShieldPlus className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    title={t("resetPassword")}
                    aria-label={t("resetPassword")}
                    disabled={pending}
                    onClick={() => {
                      if (window.confirm(t("confirmReset", { user: user.fullName }))) {
                        run(() => resetPasswordAction(user.id), (r) => setRevealed({ email: user.email, password: r.temporaryPassword ?? "" }))
                      }
                    }}
                  >
                    <KeyRound className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    title={t("forceLogout")}
                    aria-label={t("forceLogout")}
                    disabled={pending}
                    onClick={() => run(() => forceLogoutAction(user.id), () => toast.success(t("loggedOut")))}
                  >
                    <LogOut className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    title={user.active ? t("deactivate") : t("activate")}
                    aria-label={user.active ? t("deactivate") : t("activate")}
                    disabled={pending || (user.id === currentUserId && user.active)}
                    onClick={() => {
                      if (!user.active || window.confirm(t("confirmDeactivate", { user: user.fullName }))) {
                        run(() => setUserActiveAction(user.id, !user.active), () => toast.success(user.active ? t("deactivated") : t("activated")))
                      }
                    }}
                  >
                    <Power className="size-4" />
                  </Button>
                </div>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("newUser")}</DialogTitle>
            <DialogDescription>{t("newUserHint")}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="user-name">{t("fullName")}</Label>
              <Input id="user-name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="user-email">{t("email")}</Label>
              <Input id="user-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
            </div>
            <RolePicker roleKey={form.roleKey} scopeId={form.scopeId} onChange={(next) => setForm({ ...form, ...next })} branches={branches} companies={companies} />
            {formError ? <p role="alert" className="text-sm text-destructive">{formError}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>{tCommon("cancel")}</Button>
            <Button onClick={submitCreate} disabled={pending}>
              {pending ? <Loader2 className="size-4 animate-spin" /> : null}
              {t("create")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={roleTarget !== null} onOpenChange={(open) => !open && setRoleTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("addRole")}</DialogTitle>
            <DialogDescription>{roleTarget?.fullName}</DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-3">
            <RolePicker roleKey={roleForm.roleKey} scopeId={roleForm.scopeId} onChange={setRoleForm} branches={branches} companies={companies} />
            {roleError ? <p role="alert" className="text-sm text-destructive">{roleError}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRoleTarget(null)}>{tCommon("cancel")}</Button>
            <Button onClick={submitRole} disabled={pending}>
              {pending ? <Loader2 className="size-4 animate-spin" /> : null}
              {t("assign")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={revealed !== null} onOpenChange={(open) => !open && setRevealed(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("tempPasswordTitle")}</DialogTitle>
            <DialogDescription>{t("tempPasswordHint", { email: revealed?.email ?? "" })}</DialogDescription>
          </DialogHeader>
          <code className="select-all rounded-md bg-muted px-3 py-2 text-center text-lg tracking-wider" data-testid="temp-password">
            {revealed?.password}
          </code>
          <p className="text-xs text-muted-foreground">{t("tempPasswordWarning")}</p>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                void navigator.clipboard?.writeText(revealed?.password ?? "")
                toast.success(t("copied"))
              }}
            >
              {t("copy")}
            </Button>
            <Button onClick={() => setRevealed(null)}>{t("close")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
