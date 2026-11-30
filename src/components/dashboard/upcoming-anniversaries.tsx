import { Award } from "lucide-react"
import { getFormatter, getTranslations } from "next-intl/server"

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { EmptyState } from "@/components/common/empty-state"
import { Link } from "@/i18n/navigation"
import { getUpcomingAnniversaries } from "@/lib/dashboard-service"

function initials(name: string) {
  return name
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase()
}

export async function UpcomingAnniversaries() {
  const t = await getTranslations("UpcomingAnniversaries")
  const format = await getFormatter()
  const anniversaries = await getUpcomingAnniversaries()

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        {anniversaries.length === 0 ? (
          <EmptyState
            icon={Award}
            title={t("emptyTitle")}
            description={t("emptyDescription")}
          />
        ) : (
          <ul className="flex flex-col gap-4">
            {anniversaries.map((person) => (
              <li key={person.id}>
                <Link
                  href={`/employees/${person.id}`}
                  className="flex items-center gap-3 rounded-md outline-none hover:opacity-80 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <Avatar size="sm">
                    <AvatarImage src={person.avatarUrl} alt={person.name} />
                    <AvatarFallback className="bg-accent text-accent-foreground text-[11px]">
                      {initials(person.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm font-medium text-foreground">
                      {person.name}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {person.department}
                    </span>
                  </div>
                  <Badge variant="secondary" className="shrink-0 tabular-nums">
                    {t("years", { years: person.years })}
                  </Badge>
                  <div className="flex shrink-0 flex-col items-end text-xs text-muted-foreground tabular-nums">
                    <span className="font-medium">
                      {format.dateTime(new Date(person.date), { month: "long", day: "numeric" })}
                    </span>
                    <span>{t("daysLeft", { days: person.daysUntil })}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
