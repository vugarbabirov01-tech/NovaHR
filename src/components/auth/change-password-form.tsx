"use client"

import { useActionState } from "react"
import { useTranslations } from "next-intl"
import { KeyRound, Loader2 } from "lucide-react"

import { changePasswordAction, type ChangePasswordFormState } from "@/lib/auth/actions"
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password-policy"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function ChangePasswordForm({ locale, forced }: { locale: string; forced: boolean }) {
  const t = useTranslations("Auth")
  const [state, formAction, pending] = useActionState<ChangePasswordFormState, FormData>(changePasswordAction.bind(null, locale), undefined)

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="text-lg">{t("changeTitle")}</CardTitle>
        <CardDescription>{forced ? t("changeForced") : t("changeVoluntary")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="currentPassword">{t("currentPassword")}</Label>
            <Input id="currentPassword" name="currentPassword" type="password" autoComplete="current-password" required autoFocus />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="newPassword">{t("newPassword")}</Label>
            <Input id="newPassword" name="newPassword" type="password" autoComplete="new-password" required minLength={MIN_PASSWORD_LENGTH} />
            <p className="text-xs text-muted-foreground">{t("passwordHint", { min: MIN_PASSWORD_LENGTH })}</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="confirmPassword">{t("confirmPassword")}</Label>
            <Input id="confirmPassword" name="confirmPassword" type="password" autoComplete="new-password" required />
          </div>
          {state?.error && (
            <p role="alert" className="text-sm text-destructive">
              {t(`errors.${state.error}`, { min: MIN_PASSWORD_LENGTH })}
            </p>
          )}
          <Button type="submit" disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <KeyRound className="size-4" />}
            {t("changeSubmit")}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
