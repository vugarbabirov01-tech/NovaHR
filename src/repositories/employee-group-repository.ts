import { prisma } from "@/lib/prisma"
import type { EmployeeGroupModel } from "@/generated/prisma/models"

export type { EmployeeGroupModel as EmployeeGroup }

export interface EmployeeGroupInput {
  name: string
  description?: string
}

export function findAllEmployeeGroups(): Promise<EmployeeGroupModel[]> {
  return prisma.employeeGroup.findMany({ orderBy: { name: "asc" } })
}

export function findEmployeeGroupById(id: string): Promise<EmployeeGroupModel | null> {
  return prisma.employeeGroup.findUnique({ where: { id } })
}

export function createEmployeeGroup(input: EmployeeGroupInput): Promise<EmployeeGroupModel> {
  return prisma.employeeGroup.create({ data: { name: input.name, description: input.description || null } })
}

export function updateEmployeeGroup(id: string, input: EmployeeGroupInput): Promise<EmployeeGroupModel> {
  return prisma.employeeGroup.update({
    where: { id },
    data: { name: input.name, description: input.description || null },
  })
}

export function setEmployeeGroupActive(id: string, active: boolean): Promise<EmployeeGroupModel> {
  return prisma.employeeGroup.update({ where: { id }, data: { active } })
}

/** Permanent removal. The caller must first confirm no employee refers to it. */
export function deleteEmployeeGroup(id: string): Promise<EmployeeGroupModel> {
  return prisma.employeeGroup.delete({ where: { id } })
}
