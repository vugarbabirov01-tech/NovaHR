"use client"

import { useActionState } from "react"
import { useTranslations } from "next-intl"
import { Loader2, LogIn } from "lucide-react"

import { loginAction, type LoginFormState } from "@/lib/auth/actions"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

export function LoginForm({ locale }: { locale: string }) {
  const t = useTranslations("Auth")
  const [state, formAction, pending] = useActionState<LoginFormState, FormData>(loginAction.bind(null, locale), undefined)

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle className="text-lg">{t("loginTitle")}</CardTitle>
        <CardDescription>{t("loginSubtitle")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form action={formAction} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="email">{t("email")}</Label>
            <Input id="email" name="email" type="email" autoComplete="username" defaultValue={state?.email} required autoFocus={!state?.email} />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="password">{t("password")}</Label>
            <Input id="password" name="password" type="password" autoComplete="current-password" required autoFocus={!!state?.email} />
          </div>
          {state?.error && (
            <p role="alert" className="text-sm text-destructive">
              {t(`errors.${state.error}`)}
            </p>
          )}
          <Button type="submit" disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : <LogIn className="size-4" />}
            {t("signIn")}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
