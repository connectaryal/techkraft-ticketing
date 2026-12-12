import {
  customerInfoSchema,
  type CustomerInfo,
  type CustomerValidationErrors,
} from "@workspace/shared"

export type { CustomerValidationErrors }

export function validateCustomerInfo(
  customer: CustomerInfo
): CustomerValidationErrors {
  const result = customerInfoSchema.safeParse(customer)
  if (result.success) {
    return {}
  }

  const errors: CustomerValidationErrors = {}
  for (const issue of result.error.issues) {
    const field = issue.path[0]
    if (
      (field === "fullName" || field === "email" || field === "phone") &&
      !errors[field]
    ) {
      errors[field] = issue.message
    }
  }
  return errors
}

export function hasValidationErrors(errors: CustomerValidationErrors): boolean {
  return Object.keys(errors).length > 0
}
