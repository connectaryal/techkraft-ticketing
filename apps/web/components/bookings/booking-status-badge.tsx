import { CheckCircle2, Clock, TimerOff, XCircle } from "lucide-react"
import { Badge } from "@workspace/ui/components/badge"
import type { ApiBookingStatus } from "@workspace/shared"

interface BookingStatusBadgeProps {
  status: ApiBookingStatus
  className?: string
}

const STATUS_CONFIG: Record<
  ApiBookingStatus,
  {
    label: string
    variant: "success" | "warning" | "destructive" | "secondary"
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
  EXPIRED: {
    label: "Expired",
    variant: "secondary",
    Icon: TimerOff,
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
