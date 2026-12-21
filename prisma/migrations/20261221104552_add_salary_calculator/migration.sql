-- CreateTable
CREATE TABLE "salary_calculator_settings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "config" JSONB NOT NULL,
    "updatedBy" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "salary_calculator_employee_inputs" (
    "employeeId" TEXT NOT NULL PRIMARY KEY,
    "licence" TEXT,
    "distinction" TEXT,
    "overrides" JSONB,
    "note" TEXT,
    "updatedBy" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "salary_calculator_employee_inputs_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "salary_calculator_audit_entries" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "kind" TEXT NOT NULL,
    "employeeId" TEXT,
    "before" JSONB,
    "after" JSONB,
    "note" TEXT,
    "userId" TEXT,
    "userName" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateIndex
CREATE INDEX "salary_calculator_audit_entries_kind_createdAt_idx" ON "salary_calculator_audit_entries"("kind", "createdAt");

-- CreateIndex
CREATE INDEX "salary_calculator_audit_entries_employeeId_idx" ON "salary_calculator_audit_entries"("employeeId");
