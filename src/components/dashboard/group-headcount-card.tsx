import { getFormatter, getTranslations } from "next-intl/server"

import { Link } from "@/i18n/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import type { GroupHeadcount } from "@/lib/employee-groups"
import { NO_GROUP_VALUE } from "@/types/employee-filters"

/** "Qruplar üzrə Əməkdaş Sayı" — one tile per group, each opening that group's employee list. */
export async function GroupHeadcountCard({ data }: { data: GroupHeadcount[] }) {
  const t = await getTranslations("Dashboard.groupHeadcount")
  const format = await getFormatter()

  // No groups set up yet: nothing to compare, so no empty card either.
  if (data.every((group) => !group.id)) return null

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("title")}</CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {data.map((group) => (
            <Link
              key={group.id ?? NO_GROUP_VALUE}
              href={`/employees?group=${group.id ?? NO_GROUP_VALUE}&status=active`}
              className="flex items-center justify-between gap-3 rounded-lg border border-border px-4 py-3 transition-colors outline-none hover:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="truncate text-sm font-medium text-foreground">{group.name ?? t("withoutGroup")}</span>
              <span className="font-heading text-xl font-semibold text-foreground tabular-nums">
                {format.number(group.employees)}
              </span>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
