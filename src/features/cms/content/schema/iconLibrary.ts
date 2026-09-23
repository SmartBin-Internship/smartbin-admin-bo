import {
  Activity,
  BarChart3,
  BatteryCharging,
  Bell,
  Boxes,
  CheckCircle2,
  Clock,
  Cloud,
  Cpu,
  Gauge,
  Globe,
  HelpCircle,
  Leaf,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  Radio,
  RefreshCcw,
  Settings,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Star,
  Sun,
  Thermometer,
  TrendingUp,
  Trash2,
  Truck,
  Users,
  Wifi,
  Zap,
  type LucideIcon,
} from "lucide-react";

/**
 * Curated set of icons editors can attach to a Home page highlight/feature
 * card. Keyed by name so it can be stored as plain text in `CardItem.icon`.
 */
export const ICON_LIBRARY: Record<string, LucideIcon> = {
  ShieldCheck,
  Gauge,
  Smartphone,
  Leaf,
  Radio,
  BarChart3,
  MapPin,
  Bell,
  Clock,
  BatteryCharging,
  Trash2,
  Sparkles,
  Star,
  Zap,
  Globe,
  Users,
  Settings,
  Lock,
  Wifi,
  CheckCircle2,
  TrendingUp,
  Cpu,
  Cloud,
  Sun,
  Thermometer,
  Truck,
  Boxes,
  Activity,
  RefreshCcw,
  MessageSquare,
  HelpCircle,
  Phone,
  Mail,
};

export const DEFAULT_CARD_ICON = "Sparkles";

export const ICON_OPTIONS: { value: string; icon: LucideIcon }[] =
  Object.entries(ICON_LIBRARY).map(([value, icon]) => ({ value, icon }));

/** Resolve a stored icon name to its component, falling back for unknown/blank names. */
export function getCardIcon(name?: string): LucideIcon {
  if (name && ICON_LIBRARY[name]) return ICON_LIBRARY[name];
  return ICON_LIBRARY[DEFAULT_CARD_ICON];
}
