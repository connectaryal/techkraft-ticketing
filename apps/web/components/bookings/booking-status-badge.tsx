import { CheckCircle2, Clock, XCircle } from "lucide-react"
import { Badge } from "@workspace/ui/components/badge"
import type { BookingStatus } from "@workspace/shared"

interface BookingStatusBadgeProps {
  status: BookingStatus
  className?: string
}

const STATUS_CONFIG: Record<
  BookingStatus,
  {
    label: string
    variant: "success" | "warning" | "destructive"
    Icon: typeof CheckCircle2
  }
> = {
  CONFIRMED: {
    label: "Confirmed",
    variant: "success",
    Icon: CheckCircle2,
  },
  PENDING: {
    label: "Pending",
    variant: "warning",
    Icon: Clock,
  },
  FAILED: {
    label: "Failed",
    variant: "destructive",
    Icon: XCircle,
  },
}

export function BookingStatusBadge({
  status,
  className,
}: BookingStatusBadgeProps) {
  const { label, variant, Icon } = STATUS_CONFIG[status]

  return (
    <Badge variant={variant} className={className}>
      <Icon className="size-3.5" aria-hidden="true" />
      <span>{label}</span>
    </Badge>
  )
}
