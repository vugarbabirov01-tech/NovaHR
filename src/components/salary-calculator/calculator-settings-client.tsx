"use client"

import { useMemo, useState, useTransition } from "react"
import { useTranslations } from "next-intl"
import { useRouter } from "@/i18n/navigation"
import { AlertTriangle, Plus, RotateCcw, Save, Trash2 } from "lucide-react"

import { Alert, AlertDescription } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { resetCalculatorSettingsAction, saveCalculatorSettingsAction } from "@/app/[locale]/(app)/salary-calculator/actions"
import type { ConfigChange } from "@/lib/salary-calculator/changes"
import type { CategoryRule, CoefficientBand, SalaryCalculatorConfig } from "@/lib/salary-calculator/config"

interface HistoryEntry {
  id: string
  at: string
  userName: string | null
  note: string | null
  changes: ConfigChange[]
}

interface Props {
  initialConfig: SalaryCalculatorConfig
  isDefault: boolean
  canEdit: boolean
  positions: { key: string; label: string; count: number }[]
  novaDepartments: string[]
  history: HistoryEntry[]
}

const selectClass =
  "h-8 rounded-lg border border-input bg-transparent px-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 dark:bg-input/30"

/** Empty text → null; anything else → a number (NaN is caught by validation). */
function parseNumber(value: string): number | null {
  return value.trim() === "" ? null : Number(value.replace(",", "."))
}

function NumberCell({
  value,
  onChange,
  disabled,
  className = "w-20",
}: {
  value: number | null | undefined
  onChange: (value: number | null) => void
  disabled: boolean
  className?: string
}) {
  // The typed text is kept as typed ("1.", "1.0" on the way to "1.05"); it
  // is replaced only when the value changes from outside (discard, reset).
  const [text, setText] = useState(value == null ? "" : String(value))
  const parsed = parseNumber(text)
  const shown = Object.is(parsed, value ?? null) ? text : value == null ? "" : String(value)
  return (
    <Input
      type="text"
      inputMode="decimal"
      className={`h-7 tabular-nums ${className}`}
      value={shown}
      disabled={disabled}
      aria-invalid={Number.isNaN(parsed) || undefined}
      onChange={(e) => {
        setText(e.target.value)
        onChange(parseNumber(e.target.value))
      }}
    />
  )
}

export function CalculatorSettingsClient({ initialConfig, isDefault, canEdit, positions, novaDepartments, history }: Props) {
  const t = useTranslations("SalaryCalculator")
  const router = useRouter()
  const [config, setConfig] = useState<SalaryCalculatorConfig>(initialConfig)
  const [saved, setSaved] = useState<SalaryCalculatorConfig>(initialConfig)
  const [note, setNote] = useState("")
  const [errors, setErrors] = useState<string[]>([])
  const [message, setMessage] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [tableCategory, setTableCategory] = useState(initialConfig.categories.find((c) => c.name === "İşçi")?.name ?? initialConfig.categories[0]?.name ?? "")
  const [newCategory, setNewCategory] = useState("")
  const [newKeys, setNewKeys] = useState({ licenceBases: "", distinctions: "" })
  const dirty = useMemo(() => JSON.stringify(config) !== JSON.stringify(saved), [config, saved])
  const disabled = !canEdit || isPending

  function update(mutate: (draft: SalaryCalculatorConfig) => void) {
    setConfig((current) => {
      const draft = structuredClone(current)
      mutate(draft)
      return draft
    })
    setMessage(null)
  }

  function updateCategory(name: string, mutate: (c: CategoryRule) => void) {
    update((d) => {
      const c = d.categories.find((x) => x.name === name)
      if (c) mutate(c)
    })
  }

  function save() {
    startTransition(async () => {
      const result = await saveCalculatorSettingsAction(config, note)
      if (result.success) {
        setSaved(config)
        setNote("")
        setErrors([])
        setMessage(t("saved"))
        router.refresh()
      } else setErrors(result.errors)
    })
  }

  function reset() {
    if (!window.confirm(t("resetConfirm"))) return
    startTransition(async () => {
      const result = await resetCalculatorSettingsAction(note || t("resetNote"))
      if (result.success) {
        setErrors([])
        setNote("")
        setMessage(t("resetDone"))
        router.refresh()
        window.location.reload()
      } else setErrors(result.errors)
    })
  }

  function addCategory() {
    const name = newCategory.trim()
    if (!name || config.categories.some((c) => c.name === name)) return
    update((d) => {
      d.categories.push({ name, base: null, max: null, staj: { enabled: false, bands: [] }, headcount: { enabled: false, bands: [] } })
    })
    setNewCategory("")
  }

  function removeCategory(name: string) {
    const used = Object.values(config.positionCategories).filter((c) => c === name).length
    if (!window.confirm(t("removeCategoryConfirm", { name, count: used }))) return
    update((d) => {
      d.categories = d.categories.filter((c) => c.name !== name)
      for (const [p, c] of Object.entries(d.positionCategories)) if (c === name) delete d.positionCategories[p]
    })
    if (tableCategory === name) setTableCategory(config.categories[0]?.name ?? "")
  }

  const unmappedPositions = positions.filter((p) => !config.positionCategories[p.key])
  const unmappedPeople = unmappedPositions.reduce((sum, p) => sum + p.count, 0)

  function renderBandTable(kind: "staj" | "headcount") {
    const category = config.categories.find((c) => c.name === tableCategory)
    if (!category) return null
    const table = category[kind]
    const setBands = (mutate: (bands: CoefficientBand[]) => void) => updateCategory(category.name, (c) => mutate(c[kind].bands))
    return (
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <select className={selectClass} value={tableCategory} onChange={(e) => setTableCategory(e.target.value)} aria-label={t("category")}>
            {config.categories.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
          <label className="flex items-center gap-2 text-sm">
            <Switch
              checked={table.enabled}
              disabled={disabled}
              onCheckedChange={(v) => updateCategory(category.name, (c) => (c[kind].enabled = v))}
            />
            {kind === "staj" ? t("stajEnabled") : t("headcountEnabled")}
          </label>
          {!table.enabled ? <Badge variant="secondary">{t("tableOff")}</Badge> : null}
        </div>
        <div className="overflow-x-auto rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="whitespace-nowrap">{kind === "staj" ? t("yearsFrom") : t("peopleFrom")}</TableHead>
                <TableHead className="whitespace-nowrap">{kind === "staj" ? t("yearsTo") : t("peopleTo")}</TableHead>
                {config.departments.map((d) => (
                  <TableHead key={d} className="min-w-24 text-xs whitespace-normal">
                    {d}
                  </TableHead>
                ))}
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {table.bands.map((band, i) => (
                <TableRow key={i}>
                  <TableCell>
                    <NumberCell className="w-16" value={band.min} disabled={disabled} onChange={(v) => setBands((b) => (b[i].min = v ?? 0))} />
                  </TableCell>
                  <TableCell>
                    <NumberCell className="w-16" value={band.max} disabled={disabled} onChange={(v) => setBands((b) => (b[i].max = v ?? 0))} />
                  </TableCell>
                  {config.departments.map((d) => (
                    <TableCell key={d}>
                      <NumberCell
                        value={band.values[d] ?? null}
                        disabled={disabled}
                        onChange={(v) =>
                          setBands((b) => {
                            if (v === null) delete b[i].values[d]
                            else b[i].values[d] = v
                          })
                        }
                      />
                    </TableCell>
                  ))}
                  <TableCell>
                    <Button variant="ghost" size="icon-sm" disabled={disabled} aria-label={t("removeBand")} onClick={() => setBands((b) => b.splice(i, 1))}>
                      <Trash2 />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={disabled}
            onClick={() =>
              setBands((b) => {
                const last = b[b.length - 1]
                const min = last ? last.max + 1 : kind === "staj" ? 0 : 1
                b.push({ min, max: min, values: Object.fromEntries(config.departments.map((d) => [d, 1])) })
              })
            }
          >
            <Plus /> {t("addBand")}
          </Button>
          <p className="text-xs text-muted-foreground">{kind === "staj" ? t("stajHint") : t("headcountHint")}</p>
        </div>
      </div>
    )
  }

  function renderKeyValueList(field: "licenceBases" | "distinctions") {
    const entries = Object.entries(config[field])
    const key = newKeys[field]
    const setKey = (value: string) => setNewKeys((k) => ({ ...k, [field]: value }))
    return (
      <div className="flex flex-col gap-2">
        {entries.map(([k, v]) => (
          <div key={k} className="flex items-center gap-2">
            <span className="w-12 font-mono text-sm">{k}</span>
            <NumberCell value={v} disabled={disabled} onChange={(n) => update((d) => (d[field][k] = n ?? 0))} />
            <Button
              variant="ghost"
              size="icon-sm"
              disabled={disabled}
              aria-label={t("remove")}
              onClick={() =>
                update((d) => {
                  delete d[field][k]
                })
              }
            >
              <Trash2 />
            </Button>
          </div>
        ))}
        <div className="flex items-center gap-2">
          <Input className="h-7 w-20" value={key} disabled={disabled} placeholder={t("code")} onChange={(e) => setKey(e.target.value.toUpperCase())} />
          <Button
            variant="outline"
            size="sm"
            disabled={disabled || !key.trim() || key.trim() in config[field]}
            onClick={() => {
              update((d) => (d[field][key.trim()] = field === "distinctions" ? 1 : 0))
              setKey("")
            }}
          >
            <Plus /> {t("add")}
          </Button>
        </div>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4 pb-24">
      <Alert>
        <AlertTriangle />
        <AlertDescription>{t("noSalaryChanges")}</AlertDescription>
      </Alert>
      {isDefault ? <p className="text-sm text-muted-foreground">{t("usingDefaults")}</p> : null}
      {!canEdit ? <p className="text-sm text-muted-foreground">{t("readOnly")}</p> : null}

      <Tabs defaultValue="categories">
        <div className="overflow-x-auto">
          <TabsList variant="line" className="w-max min-w-full justify-start border-b border-border">
            <TabsTrigger value="categories">{t("tabCategories")}</TabsTrigger>
            <TabsTrigger value="staj">{t("tabStaj")}</TabsTrigger>
            <TabsTrigger value="headcount">{t("tabHeadcount")}</TabsTrigger>
            <TabsTrigger value="positions">
              {t("tabPositions")}
              {unmappedPositions.length ? <Badge variant="destructive" className="ml-1">{unmappedPositions.length}</Badge> : null}
            </TabsTrigger>
            <TabsTrigger value="general">{t("tabGeneral")}</TabsTrigger>
            <TabsTrigger value="history">{t("tabHistory")}</TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="categories" className="pt-4">
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("category")}</TableHead>
                  <TableHead>{t("base")}</TableHead>
                  <TableHead>{t("max")}</TableHead>
                  <TableHead className="whitespace-normal">{t("newEmployeeBase")}</TableHead>
                  <TableHead className="whitespace-normal">{t("baseFromRealSalary")}</TableHead>
                  <TableHead className="whitespace-normal">{t("stajEnabled")}</TableHead>
                  <TableHead className="whitespace-normal">{t("headcountEnabled")}</TableHead>
                  <TableHead className="whitespace-normal">{t("headcountMinTenure")}</TableHead>
                  <TableHead className="text-right">{t("positionCount")}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {config.categories.map((c) => (
                  <TableRow key={c.name}>
                    <TableCell className="font-medium whitespace-nowrap">{c.name}</TableCell>
                    <TableCell>
                      <NumberCell value={c.base} disabled={disabled || !!c.baseFromRealSalary} onChange={(v) => updateCategory(c.name, (x) => (x.base = v))} />
                    </TableCell>
                    <TableCell>
                      <NumberCell value={c.max} disabled={disabled} onChange={(v) => updateCategory(c.name, (x) => (x.max = v))} />
                    </TableCell>
                    <TableCell>
                      <Switch checked={!!c.newEmployeeBase} disabled={disabled} onCheckedChange={(v) => updateCategory(c.name, (x) => (x.newEmployeeBase = v || undefined))} />
                    </TableCell>
                    <TableCell>
                      <Switch checked={!!c.baseFromRealSalary} disabled={disabled} onCheckedChange={(v) => updateCategory(c.name, (x) => (x.baseFromRealSalary = v || undefined))} />
                    </TableCell>
                    <TableCell>
                      <Switch checked={c.staj.enabled} disabled={disabled} onCheckedChange={(v) => updateCategory(c.name, (x) => (x.staj.enabled = v))} />
                    </TableCell>
                    <TableCell>
                      <Switch checked={c.headcount.enabled} disabled={disabled} onCheckedChange={(v) => updateCategory(c.name, (x) => (x.headcount.enabled = v))} />
                    </TableCell>
                    <TableCell>
                      <NumberCell
                        className="w-16"
                        value={c.headcount.minTenureYears ?? null}
                        disabled={disabled || !c.headcount.enabled}
                        onChange={(v) => updateCategory(c.name, (x) => (x.headcount.minTenureYears = v ?? undefined))}
                      />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {positions.filter((p) => config.positionCategories[p.key] === c.name).reduce((s, p) => s + p.count, 0)}
                    </TableCell>
                    <TableCell>
                      <Button variant="ghost" size="icon-sm" disabled={disabled} aria-label={t("remove")} onClick={() => removeCategory(c.name)}>
                        <Trash2 />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Input className="h-8 w-56" value={newCategory} disabled={disabled} placeholder={t("newCategoryPlaceholder")} onChange={(e) => setNewCategory(e.target.value)} />
            <Button variant="outline" size="sm" disabled={disabled || !newCategory.trim()} onClick={addCategory}>
              <Plus /> {t("addCategory")}
            </Button>
            <p className="text-xs text-muted-foreground">{t("categoriesHint")}</p>
          </div>
        </TabsContent>

        <TabsContent value="staj" className="pt-4">
          {renderBandTable("staj")}
        </TabsContent>
        <TabsContent value="headcount" className="pt-4">
          {renderBandTable("headcount")}
        </TabsContent>

        <TabsContent value="positions" className="pt-4">
          {unmappedPositions.length ? (
            <Alert className="mb-3">
              <AlertTriangle />
              <AlertDescription>{t("unmappedWarning", { positions: unmappedPositions.length, people: unmappedPeople })}</AlertDescription>
            </Alert>
          ) : null}
          <div className="overflow-x-auto rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("position")}</TableHead>
                  <TableHead className="text-right">{t("people")}</TableHead>
                  <TableHead>{t("category")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {positions.map((p) => (
                  <TableRow key={p.key}>
                    <TableCell>{p.label}</TableCell>
                    <TableCell className="text-right tabular-nums">{p.count}</TableCell>
                    <TableCell>
                      <select
                        className={selectClass}
                        value={config.positionCategories[p.key] ?? ""}
                        disabled={disabled}
                        aria-label={t("category")}
                        onChange={(e) =>
                          update((d) => {
                            if (e.target.value) d.positionCategories[p.key] = e.target.value
                            else delete d.positionCategories[p.key]
                          })
                        }
                      >
                        <option value="">{t("noCategory")}</option>
                        {config.categories.map((c) => (
                          <option key={c.name} value={c.name}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>

        <TabsContent value="general" className="pt-4">
          <div className="grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>{t("generalTitle")}</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm">
                <label className="flex items-center justify-between gap-3">
                  {t("newEmployeeBaseAmount")}
                  <NumberCell value={config.newEmployeeBase} disabled={disabled} onChange={(v) => update((d) => (d.newEmployeeBase = v ?? 0))} />
                </label>
                <label className="flex items-center justify-between gap-3">
                  {t("capAtMaximum")}
                  <Switch checked={config.capAtMaximum} disabled={disabled} onCheckedChange={(v) => update((d) => (d.capAtMaximum = v))} />
                </label>
                <label className="flex items-center justify-between gap-3">
                  {t("tenureFrom")}
                  <select
                    className={selectClass}
                    value={config.tenureFrom}
                    disabled={disabled}
                    onChange={(e) => update((d) => (d.tenureFrom = e.target.value as SalaryCalculatorConfig["tenureFrom"]))}
                  >
                    <option value="hireDate">{t("tenureFromHireDate")}</option>
                    <option value="actualStart">{t("tenureFromActualStart")}</option>
                  </select>
                </label>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t("departmentRulesTitle")}</CardTitle>
                <CardDescription>{t("departmentRulesHint")}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-sm">
                {config.departmentRules.map((rule, i) => (
                  <div key={i} className="flex flex-wrap items-center gap-2">
                    {rule.positionContains !== undefined ? (
                      <>
                        <span>{t("rulePositionContains")}</span>
                        <Input
                          className="h-7 w-32"
                          value={rule.positionContains}
                          disabled={disabled}
                          onChange={(e) => update((d) => (d.departmentRules[i].positionContains = e.target.value))}
                        />
                      </>
                    ) : (
                      <>
                        <span>{t("ruleNovaDepartment")}</span>
                        <select
                          className={selectClass}
                          value={rule.novaDepartment ?? ""}
                          disabled={disabled}
                          onChange={(e) => update((d) => (d.departmentRules[i].novaDepartment = e.target.value))}
                        >
                          {novaDepartments.map((nd) => (
                            <option key={nd} value={nd}>
                              {nd}
                            </option>
                          ))}
                        </select>
                      </>
                    )}
                    <span>→</span>
                    <select
                      className={selectClass}
                      value={rule.coefficientDepartment}
                      disabled={disabled}
                      onChange={(e) => update((d) => (d.departmentRules[i].coefficientDepartment = e.target.value))}
                    >
                      {config.departments.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      disabled={disabled}
                      aria-label={t("remove")}
                      onClick={() => update((d) => d.departmentRules.splice(i, 1))}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                ))}
                <div className="flex flex-wrap items-center gap-2">
                  <span>{t("ruleOtherwise")}</span>
                  <select
                    className={selectClass}
                    value={config.defaultDepartment}
                    disabled={disabled}
                    onChange={(e) => update((d) => (d.defaultDepartment = e.target.value))}
                  >
                    {config.departments.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={disabled}
                    onClick={() => update((d) => d.departmentRules.push({ positionContains: "", coefficientDepartment: d.defaultDepartment }))}
                  >
                    <Plus /> {t("addPositionRule")}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={disabled || novaDepartments.length === 0}
                    onClick={() => update((d) => d.departmentRules.push({ novaDepartment: novaDepartments[0], coefficientDepartment: d.defaultDepartment }))}
                  >
                    <Plus /> {t("addDepartmentRule")}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t("licenceTitle")}</CardTitle>
                <CardDescription>{t("licenceHint")}</CardDescription>
              </CardHeader>
              <CardContent>
                {renderKeyValueList("licenceBases")}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>{t("distinctionTitle")}</CardTitle>
                <CardDescription>{t("distinctionHint")}</CardDescription>
              </CardHeader>
              <CardContent>
                {renderKeyValueList("distinctions")}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="history" className="pt-4">
          {history.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t("historyEmpty")}</p>
          ) : (
            <div className="flex flex-col gap-3">
              {history.map((h) => (
                <Card key={h.id}>
                  <CardHeader>
                    <CardTitle className="text-sm">
                      {new Date(h.at).toLocaleString("az-AZ")} · {h.userName ?? "—"}
                    </CardTitle>
                    {h.note ? <CardDescription>{h.note}</CardDescription> : null}
                  </CardHeader>
                  <CardContent>
                    {h.changes.length === 0 ? (
                      <p className="text-sm text-muted-foreground">{t("historyNoChange")}</p>
                    ) : (
                      <ul className="list-disc pl-5 text-sm">
                        {h.changes.slice(0, 40).map((c, i) => (
                          <li key={i}>
                            {c.subject ? <span className="font-medium">{c.subject}: </span> : null}
                            {t(`change.${c.field}`)}
                            {c.from !== undefined ? ` ${c.from} → ${c.to}` : null}
                          </li>
                        ))}
                        {h.changes.length > 40 ? <li>{t("historyMore", { count: h.changes.length - 40 })}</li> : null}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>
      </Tabs>

      {errors.length ? (
        <Alert variant="destructive">
          <AlertTriangle />
          <AlertDescription>
            <p>{t("invalid")}</p>
            <ul className="list-disc pl-5">
              {errors.slice(0, 10).map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      ) : null}

      {canEdit ? (
        <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center gap-2 border-t bg-background/95 px-1 py-3 backdrop-blur">
          <Input className="h-8 max-w-md flex-1" value={note} placeholder={t("notePlaceholder")} disabled={isPending} onChange={(e) => setNote(e.target.value)} />
          <Button size="sm" disabled={!dirty || isPending} onClick={save}>
            <Save /> {t("save")}
          </Button>
          <Button size="sm" variant="outline" disabled={!dirty || isPending} onClick={() => setConfig(saved)}>
            {t("discard")}
          </Button>
          <Button size="sm" variant="ghost" disabled={isPending || isDefault} onClick={reset}>
            <RotateCcw /> {t("resetToExcel")}
          </Button>
          {dirty ? <span className="text-xs text-amber-600">{t("unsaved")}</span> : null}
          {message ? <span className="text-xs text-emerald-600">{message}</span> : null}
        </div>
      ) : null}
    </div>
  )
}
