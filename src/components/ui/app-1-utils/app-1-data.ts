import type { ChartConfig } from "@/components/ui/chart"

export interface TeamMember {
  name: string
  role: string
  initials: string
  tint: string
}

export interface DashboardProject {
  id: string
  name: string
  description: string
  status: "In progress" | "In review" | "Planning"
  progress: number
  dueDate: string
  team: TeamMember[]
}

export interface ActivityEntry {
  id: string
  person: TeamMember
  action: string
  time: string
}

export const app1Team: TeamMember[] = [
  {
    name: "Sarah Kim",
    role: "Design",
    initials: "SK",
    tint: "bg-zinc-900 text-zinc-50 dark:bg-zinc-100 dark:text-zinc-900",
  },
  {
    name: "John Doe",
    role: "Engineering",
    initials: "JD",
    tint: "bg-slate-700 text-slate-50 dark:bg-slate-300 dark:text-slate-900",
  },
  {
    name: "Mike Taylor",
    role: "Engineering",
    initials: "MT",
    tint: "bg-neutral-600 text-neutral-50 dark:bg-neutral-300 dark:text-neutral-900",
  },
  {
    name: "Lisa Park",
    role: "Product",
    initials: "LP",
    tint: "bg-stone-700 text-stone-50 dark:bg-stone-300 dark:text-stone-900",
  },
  {
    name: "Ravi Singh",
    role: "Data",
    initials: "RS",
    tint: "bg-zinc-700 text-zinc-50 dark:bg-zinc-200 dark:text-zinc-900",
  },
]

export const app1User = {
  name: "Jordan Diaz",
  email: "jordan@pulseworkspace.io",
  initials: "JD",
  tint: "bg-primary text-primary-foreground",
}

export const app1Chart = [
  { week: "Wk 1", opened: 34, completed: 28 },
  { week: "Wk 2", opened: 41, completed: 33 },
  { week: "Wk 3", opened: 29, completed: 37 },
  { week: "Wk 4", opened: 45, completed: 39 },
  { week: "Wk 5", opened: 38, completed: 44 },
  { week: "Wk 6", opened: 52, completed: 46 },
  { week: "Wk 7", opened: 47, completed: 51 },
  { week: "Wk 8", opened: 43, completed: 55 },
]

export const app1ChartConfig = {
  opened: {
    label: "Opened",
    color: "var(--chart-2)",
  },
  completed: {
    label: "Completed",
    color: "var(--chart-1)",
  },
} satisfies ChartConfig

export const app1Projects: DashboardProject[] = [
  {
    id: "mobile-redesign",
    name: "Mobile app redesign",
    description: "Complete UI and UX overhaul for iOS and Android clients",
    status: "In progress",
    progress: 75,
    dueDate: "Dec 15",
    team: [app1Team[0], app1Team[1], app1Team[3]],
  },
  {
    id: "dashboard-analytics",
    name: "Dashboard analytics",
    description: "New self-serve reporting features and CSV exports",
    status: "Planning",
    progress: 45,
    dueDate: "Jan 20",
    team: [app1Team[4], app1Team[2]],
  },
  {
    id: "billing-webhooks",
    name: "Billing & webhooks v2",
    description: "Idempotent usage metering and retry queues for enterprise plans",
    status: "In review",
    progress: 92,
    dueDate: "Dec 04",
    team: [app1Team[1], app1Team[2], app1Team[4]],
  },
]

export const app1Activity: ActivityEntry[] = [
  {
    id: "act-1",
    person: app1Team[1],
    action: 'completed task "User authentication"',
    time: "2 hours ago",
  },
  {
    id: "act-2",
    person: app1Team[0],
    action: 'commented on "Mobile design system"',
    time: "4 hours ago",
  },
  {
    id: "act-3",
    person: app1Team[2],
    action: "uploaded 3 files to Billing & webhooks v2",
    time: "6 hours ago",
  },
  {
    id: "act-4",
    person: app1Team[3],
    action: "updated the Q1 project timeline",
    time: "8 hours ago",
  },
  {
    id: "act-5",
    person: app1Team[4],
    action: 'shared report "Weekly activation funnel"',
    time: "Yesterday",
  },
]
