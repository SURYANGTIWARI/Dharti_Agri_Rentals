import * as React from "react"
import { Area, AreaChart, CartesianGrid, XAxis, YAxis } from "recharts"
import {
  BarChart3,
  Bell,
  ClipboardList,
  FileText,
  Moon,
  Search,
  Sun,
  Users,
  X,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart"
import { Input } from "@/components/ui/input"
import { Progress } from "@/components/ui/progress"
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/app-1-utils/sidebar"
import {
  app1Activity,
  app1Chart,
  app1ChartConfig,
  app1Projects,
  app1User,
} from "@/components/ui/app-1-utils/app-1-data"
import {
  App1Sidebar,
  NAV_ITEMS,
  type NavSectionId,
} from "@/components/ui/app-1-utils/app-1-sidebar"

const STATS = [
  {
    label: "Total projects",
    value: "24",
    hint: "+2 from last month",
    icon: FileText,
  },
  {
    label: "Active tasks",
    value: "127",
    hint: "+12 from yesterday",
    icon: ClipboardList,
  },
  { label: "Team members", value: "16", hint: "+1 new member", icon: Users },
  {
    label: "Completion rate",
    value: "87%",
    hint: "+5% from last week",
    icon: BarChart3,
  },
]

const STATUS_VARIANT = {
  "In progress": "default",
  "In review": "secondary",
  Planning: "outline",
} as const

export function App1() {
  const [activeSection, setActiveSection] =
    React.useState<NavSectionId>("dashboard")
  const [searchOpen, setSearchOpen] = React.useState(false)
  const [searchQuery, setSearchQuery] = React.useState("")
  const searchInputRef = React.useRef<HTMLInputElement>(null)
  const [dark, setDark] = React.useState(() =>
    typeof document !== "undefined"
      ? document.documentElement.classList.contains("dark")
      : false,
  )

  React.useEffect(() => {
    document.documentElement.classList.toggle("dark", dark)
  }, [dark])

  React.useEffect(() => {
    if (searchOpen) {
      searchInputRef.current?.focus()
    }
  }, [searchOpen])

  const normalizedQuery = searchQuery.trim().toLowerCase()

  const filteredProjects = React.useMemo(() => {
    if (!normalizedQuery) return app1Projects
    return app1Projects.filter(
      (project) =>
        project.name.toLowerCase().includes(normalizedQuery) ||
        project.description.toLowerCase().includes(normalizedQuery) ||
        project.status.toLowerCase().includes(normalizedQuery),
    )
  }, [normalizedQuery])

  const filteredActivity = React.useMemo(() => {
    if (!normalizedQuery) return app1Activity
    return app1Activity.filter(
      (entry) =>
        entry.person.name.toLowerCase().includes(normalizedQuery) ||
        entry.action.toLowerCase().includes(normalizedQuery),
    )
  }, [normalizedQuery])

  const activeLabel =
    NAV_ITEMS.find((item) => item.id === activeSection)?.label ?? "Dashboard"

  return (
    <SidebarProvider>
      <App1Sidebar
        activeSection={activeSection}
        onSelectSection={setActiveSection}
      />
      {/* min-w-0 prevents flex item overflow when the permanent sidebar is visible at tablet widths */}
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-10 flex h-16 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur-xs sm:px-6">
          <SidebarTrigger aria-label="Toggle navigation" />
          <h1 className="truncate text-lg font-semibold tracking-tight">
            {activeSection === "dashboard"
              ? `Welcome back, ${app1User.name.split(" ")[0]}`
              : activeLabel}
          </h1>

          <div className="ml-auto flex items-center gap-1.5">
            {searchOpen ? (
              <div className="flex items-center gap-1">
                <Input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  onChange={(event) => setSearchQuery(event.target.value)}
                  placeholder="Filter projects & activity..."
                  aria-label="Filter projects and activity"
                  className="h-8 w-44 sm:w-64"
                />
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Close search"
                  onClick={() => {
                    setSearchQuery("")
                    setSearchOpen(false)
                  }}
                >
                  <X />
                </Button>
              </div>
            ) : (
              <Button
                variant="ghost"
                size="icon"
                aria-label="Search"
                onClick={() => setSearchOpen(true)}
              >
                <Search />
              </Button>
            )}
            <Button
              variant="ghost"
              size="icon"
              aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
              onClick={() => setDark((prev) => !prev)}
            >
              {dark ? <Sun /> : <Moon />}
            </Button>
            <Button variant="ghost" size="icon" aria-label="Notifications">
              <Bell />
            </Button>
            <Avatar className="ml-1 size-8">
              <AvatarFallback className={cn("text-xs", app1User.tint)}>
                {app1User.initials}
              </AvatarFallback>
            </Avatar>
          </div>
        </header>

        <main className="flex flex-1 flex-col gap-6 p-4 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {STATS.map((stat) => (
              <Card key={stat.label}>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium text-muted-foreground">
                    {stat.label}
                  </CardTitle>
                  <stat.icon
                    aria-hidden
                    className="size-4 text-muted-foreground"
                  />
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-semibold tracking-tight tabular-nums">
                    {stat.value}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {stat.hint}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Task throughput</CardTitle>
              <CardDescription>
                Tasks opened against tasks completed over the last eight weeks
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer config={app1ChartConfig} className="h-64 w-full">
                <AreaChart
                  data={app1Chart}
                  margin={{ left: 4, right: 8, top: 8 }}
                  accessibilityLayer
                >
                  <defs>
                    <linearGradient
                      id="app1Completed"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop
                        offset="0%"
                        stopColor="var(--color-completed)"
                        stopOpacity={0.25}
                      />
                      <stop
                        offset="100%"
                        stopColor="var(--color-completed)"
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="week"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={8}
                  />
                  <YAxis tickLine={false} axisLine={false} width={32} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <ChartLegend content={<ChartLegendContent />} />
                  <Area
                    dataKey="opened"
                    type="monotone"
                    stroke="var(--color-opened)"
                    strokeDasharray="4 4"
                    fill="none"
                    strokeWidth={2}
                  />
                  <Area
                    dataKey="completed"
                    type="monotone"
                    stroke="var(--color-completed)"
                    fill="url(#app1Completed)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ChartContainer>
            </CardContent>
          </Card>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Active projects</CardTitle>
                <CardDescription>Your current project progress</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                {filteredProjects.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No projects match &ldquo;{searchQuery}&rdquo;.
                  </p>
                ) : (
                  filteredProjects.map((project) => (
                    <div key={project.id} className="flex flex-col gap-2">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="truncate text-sm font-medium">
                          {project.name}
                        </h3>
                        <Badge variant={STATUS_VARIANT[project.status]}>
                          {project.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {project.description}
                      </p>
                      <div className="flex items-center gap-3">
                        <Progress
                          value={project.progress}
                          aria-label={`${project.name} progress`}
                        />
                        <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                          {project.progress}%
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center -space-x-1.5">
                          {project.team.map((member) => (
                            <Avatar
                              key={member.name}
                              className="size-6 ring-2 ring-card"
                            >
                              <AvatarFallback
                                className={cn("text-xs", member.tint)}
                              >
                                {member.initials}
                              </AvatarFallback>
                            </Avatar>
                          ))}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          Due {project.dueDate}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Recent activity</CardTitle>
                <CardDescription>Latest updates from your team</CardDescription>
              </CardHeader>
              <CardContent>
                {filteredActivity.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No activity matches &ldquo;{searchQuery}&rdquo;.
                  </p>
                ) : (
                  <ol className="flex flex-col gap-4">
                    {filteredActivity.map((entry) => (
                      <li key={entry.id} className="flex items-start gap-3">
                        <Avatar className="size-8">
                          <AvatarFallback
                            className={cn("text-xs", entry.person.tint)}
                          >
                            {entry.person.initials}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm leading-snug">
                            <span className="font-medium">
                              {entry.person.name}
                            </span>{" "}
                            <span className="text-muted-foreground">
                              {entry.action}
                            </span>
                          </p>
                          <p className="mt-0.5 text-xs text-muted-foreground">
                            {entry.time}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </CardContent>
            </Card>
          </div>
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}

export default App1
