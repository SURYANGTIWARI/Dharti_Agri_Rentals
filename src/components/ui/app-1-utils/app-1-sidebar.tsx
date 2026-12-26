import {
  BarChart2,
  Calendar,
  FileText,
  Home,
  MessageSquare,
  Settings,
  Sparkles,
  Users,
} from "lucide-react"

import { cn } from "@/lib/utils"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Separator } from "@/components/ui/separator"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { Sidebar, useSidebar } from "@/components/ui/app-1-utils/sidebar"
import { app1Team, app1User } from "@/components/ui/app-1-utils/app-1-data"

export const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: Home },
  { id: "analytics", label: "Analytics", icon: BarChart2 },
  { id: "team", label: "Team", icon: Users },
  { id: "messages", label: "Messages", icon: MessageSquare },
  { id: "documents", label: "Documents", icon: FileText },
  { id: "calendar", label: "Calendar", icon: Calendar },
  { id: "settings", label: "Settings", icon: Settings },
] as const

export type NavSectionId = (typeof NAV_ITEMS)[number]["id"]

interface App1SidebarProps {
  activeSection: NavSectionId
  onSelectSection: (section: NavSectionId) => void
}

export function App1Sidebar({
  activeSection,
  onSelectSection,
}: App1SidebarProps) {
  const { open, isMobile, setOpenMobile } = useSidebar()
  const expanded = isMobile || open

  return (
    <Sidebar>
      <div
        className={cn(
          "flex h-16 shrink-0 items-center border-b border-sidebar-border px-4",
          !expanded && "justify-center px-2",
        )}
      >
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
            <Sparkles className="size-4" aria-hidden />
          </div>
          {expanded && (
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold leading-tight tracking-tight">
                Pulse Workspace
              </p>
              <p className="truncate text-xs text-muted-foreground">
                SaaS Console
              </p>
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4">
        <nav aria-label="Main navigation" className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon
            const isActive = activeSection === item.id

            const button = (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => {
                  onSelectSection(item.id)
                  if (isMobile) {
                    setOpenMobile(false)
                  }
                }}
                className={cn(
                  "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-sm transition-colors",
                  !expanded && "justify-center px-2",
                  isActive
                    ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                    : "text-muted-foreground hover:bg-sidebar-accent/70 hover:text-sidebar-foreground",
                )}
              >
                <Icon className="size-4 shrink-0" aria-hidden />
                {expanded && <span className="truncate">{item.label}</span>}
              </button>
            )

            if (!expanded) {
              return (
                <Tooltip key={item.id}>
                  <TooltipTrigger asChild>{button}</TooltipTrigger>
                  <TooltipContent side="right">{item.label}</TooltipContent>
                </Tooltip>
              )
            }

            return button
          })}
        </nav>

        {expanded && (
          <>
            <Separator className="bg-sidebar-border" />
            <div className="flex flex-col gap-2.5">
              <p className="px-2.5 text-xs font-medium text-muted-foreground">
                Your team
              </p>
              <ul className="flex flex-col gap-1.5">
                {app1Team.map((member) => (
                  <li
                    key={member.name}
                    className="flex items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-sm transition-colors hover:bg-sidebar-accent/50"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar className="size-6">
                        <AvatarFallback
                          className={cn("text-xs", member.tint)}
                        >
                          {member.initials}
                        </AvatarFallback>
                      </Avatar>
                      <span className="truncate font-medium">
                        {member.name}
                      </span>
                    </div>
                    <span className="shrink-0 text-xs text-muted-foreground">
                      {member.role}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>

      <div className="shrink-0 border-t border-sidebar-border p-3">
        <div
          className={cn(
            "flex items-center gap-2.5 rounded-lg p-1.5",
            !expanded && "justify-center",
          )}
        >
          <Avatar className="size-8">
            <AvatarFallback className={cn("text-xs", app1User.tint)}>
              {app1User.initials}
            </AvatarFallback>
          </Avatar>
          {expanded && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium leading-tight">
                {app1User.name}
              </p>
              <p className="truncate text-xs text-muted-foreground">
                {app1User.email}
              </p>
            </div>
          )}
        </div>
      </div>
    </Sidebar>
  )
}
