import {
  LayoutDashboard,
  Users,
  Building2,
  Network,
  Briefcase,
  Layers,
  Landmark,
  MapPin,
  CalendarRange,
  Contact,
  ShieldCheck,
  UserSearch,
  CalendarClock,
  Fingerprint,
  Wallet,
  TrendingUp,
  Laptop,
  BarChart3,
  Settings,
  Boxes,
  Calculator,
} from "lucide-react"

import type { NavItem } from "@/types/navigation"

export const mainNav: NavItem[] = [
  { titleKey: "dashboard", href: "/dashboard", icon: LayoutDashboard },
  { titleKey: "employees", href: "/employees", icon: Users },
  { titleKey: "organization", href: "/organization", icon: Network },
  {
    titleKey: "administration",
    href: "/companies",
    icon: ShieldCheck,
    children: [
      { titleKey: "companies", href: "/companies", icon: Landmark },
      { titleKey: "employeeGroups", href: "/employee-groups", icon: Boxes },
      { titleKey: "branches", href: "/branches", icon: MapPin },
      { titleKey: "departments", href: "/departments", icon: Building2 },
      { titleKey: "positions", href: "/positions", icon: Briefcase },
      { titleKey: "grades", href: "/grades", icon: Layers },
      { titleKey: "workSchedules", href: "/work-schedules", icon: CalendarRange },
      { titleKey: "employmentTypes", href: "/employment-types", icon: Contact },
    ],
  },
  { titleKey: "recruitment", href: "/recruitment", icon: UserSearch },
  { titleKey: "leave", href: "/leave", icon: CalendarClock },
  { titleKey: "attendance", href: "/attendance", icon: Fingerprint },
  { titleKey: "payroll", href: "/payroll", icon: Wallet },
  { titleKey: "salaryCalculator", href: "/salary-calculator", icon: Calculator },
  { titleKey: "performance", href: "/performance", icon: TrendingUp },
  { titleKey: "assets", href: "/assets", icon: Laptop },
  { titleKey: "reports", href: "/reports", icon: BarChart3 },
]

/** Keeps only the items (and group children) whose href the user may open. */
export function filterNav(items: NavItem[], allowedHrefs: readonly string[]): NavItem[] {
  const allowed = new Set(allowedHrefs)
  return items.flatMap((item) => {
    if (!item.children) return allowed.has(item.href) ? [item] : []
    const children = item.children.filter((child) => allowed.has(child.href))
    return children.length > 0 ? [{ ...item, href: children[0].href, children }] : []
  })
}

export const footerNav: NavItem[] = [
  { titleKey: "settings", href: "/settings", icon: Settings },
]
