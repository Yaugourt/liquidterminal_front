import Link from "next/link"
import { Shield, PanelLeftClose, PanelLeftOpen, X } from "lucide-react"
import { NetworkSwitch } from "@/components/network/NetworkSwitch"
import { SearchTrigger } from "@/components/search/SearchTrigger"
import { NETWORKS, networkFromPath } from "@/lib/networks"
import { cn } from "@/lib/utils"
import { TokenAvatar, LiquidMark, SponsorCard } from "@/components/common"
import { useState, useEffect, useRef, useMemo } from "react"
import { useAuthContext } from "@/contexts/auth.context"
import { usePathname } from "next/navigation"
import { hasRole } from "@/lib/roleHelpers"
import { useSidebarUi } from "@/store/use-sidebar-ui"
import { useSidebarBadges } from "@/hooks/useSidebarBadges"
import { useWindowSize } from "@/hooks/use-window-size"
import {
    ALL_TOOLS_ITEM,
    activeMenuHref,
    elysiumMenu,
    hyperliquidMenu,
    menuToolsFor,
    type MenuItem,
} from "@/lib/sidebar-config"

/** Widths of the menu's layouts (the Tailwind side is the `rail:` and `full:` variants). */
const RAIL_MIN_WIDTH = 761
const FULL_MIN_WIDTH = 1181

const ADMIN_ITEM: MenuItem = { name: "User management", href: "/user", IconComponent: Shield }

interface SidebarProps {
    /** Phone drawer state; above 760 px the menu is always in place. */
    isOpen: boolean;
    /** Closes the drawer and hands the focus back to the button that opened it. */
    onClose: () => void;
}

/**
 * The side menu. Three layouts from one markup, switched by CSS only:
 * full (240 px) from 1181 px up, the 64 px icon rail from 761 to 1180 px (and
 * above when the visitor collapsed it, `data-rail` on the shell), and a drawer
 * on a phone (up to 760 px). Order: brand lockup, network switch, search,
 * then the scrolling zone (the sections, then the Tools group), then the
 * partners block, which stays outside the scroll so it is always visible.
 */
export function Sidebar({ isOpen, onClose }: SidebarProps) {
    const { user } = useAuthContext();
    const pathname = usePathname();
    const { collapsed, toggleCollapsed } = useSidebarUi();
    // Live end-of-row value (the HYPE price move).
    const badges = useSidebarBadges();
    const { width } = useWindowSize();
    const closeButtonRef = useRef<HTMLButtonElement>(null);

    const [hasMounted, setHasMounted] = useState(false);
    // Transitions stay disabled until shortly after mount so a persisted
    // collapsed state renders instantly instead of replaying its animation.
    const [animReady, setAnimReady] = useState(false);
    useEffect(() => {
        setHasMounted(true);
        const t = setTimeout(() => setAnimReady(true), 150);
        return () => clearTimeout(t);
    }, []);

    // A closed drawer is off screen: keep its links out of the keyboard's reach.
    const isClosedDrawer = width > 0 && width < RAIL_MIN_WIDTH && !isOpen;
    // Rail (labels hidden): only then do the lines need a hover title.
    const isCollapsed = hasMounted && collapsed;
    const isRail = width >= RAIL_MIN_WIDTH && (width < FULL_MIN_WIDTH || isCollapsed);

    // Drawer: the close button takes the focus on open, Escape closes.
    useEffect(() => {
        if (!isOpen) return;
        closeButtonRef.current?.focus();
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") onClose();
        };
        document.addEventListener("keydown", onKeyDown);
        return () => document.removeEventListener("keydown", onKeyDown);
    }, [isOpen, onClose]);

    const network = networkFromPath(pathname);
    const sections = network === "elysium" ? elysiumMenu : hyperliquidMenu;
    const isAdmin = hasRole(user, "ADMIN");
    const tools = useMemo<MenuItem[]>(
        () => [...menuToolsFor(network), ALL_TOOLS_ITEM, ...(isAdmin ? [ADMIN_ITEM] : [])],
        [network, isAdmin]
    );
    // One line is ever lit, whichever group it sits in.
    const activeHref = useMemo(
        () => activeMenuHref(pathname, network, [...sections, ...tools]),
        [pathname, network, sections, tools]
    );

    // Following a link closes the phone drawer.
    const closeDrawer = () => {
        if (isOpen) onClose();
    };

    const renderLine = (item: MenuItem, size: "section" | "tool") => {
        const isActive = item.href === activeHref;
        const Icon = item.IconComponent;
        const badge = item.liveBadge ? badges[item.href] : undefined;
        return (
            <li key={item.href}>
                <Link
                    href={item.href}
                    aria-current={isActive ? "page" : undefined}
                    aria-label={item.name}
                    title={isRail ? item.name : undefined}
                    onClick={closeDrawer}
                    className={cn(
                        "focus-ring flex h-8 items-center gap-3 rounded-panel px-2.5 font-medium transition-colors max-[760px]:h-10 rail:justify-center rail:px-0",
                        size === "section" ? "text-[14px]" : "text-[13px]",
                        isActive ? "bg-surface text-text-primary" : "text-text-secondary hover:bg-surface hover:text-text-primary"
                    )}
                >
                    {item.tokenIcon ? (
                        <TokenAvatar assetName={item.tokenIcon} size="xs" className="rounded-full" />
                    ) : Icon ? (
                        <Icon className={cn("h-4 w-4 shrink-0", isActive && "text-brand")} />
                    ) : null}
                    <span className="truncate rail:hidden">{item.name}</span>
                    {badge && (
                        <span className="mono ml-auto flex shrink-0 items-baseline gap-1 text-[12px] rail:hidden">
                            {badge.prefix && <span className="text-text-secondary">{badge.prefix}</span>}
                            <span className={badge.tone === "up" ? "text-up" : badge.tone === "down" ? "text-down" : "text-text-secondary"}>
                                {badge.text}
                            </span>
                        </span>
                    )}
                </Link>
            </li>
        );
    };

    return (
        <>
            {/* Veil of the phone drawer: a tap on it closes the menu. */}
            {isOpen && (
                <div
                    aria-hidden
                    className="fixed inset-0 z-40 bg-base/70 min-[761px]:hidden"
                    onClick={onClose}
                />
            )}

            <aside
                id="menu"
                aria-label="Main menu"
                inert={isClosedDrawer}
                className={cn(
                    "fixed inset-y-0 left-0 z-50 flex h-dvh w-60 flex-col border-r border-border-subtle bg-base px-3 pb-3 text-[14px] leading-5",
                    "transition-[transform,width] duration-200 ease-out",
                    "max-[760px]:w-[280px] rail:w-16 rail:px-2.5 print:hidden",
                    !isOpen && "max-[760px]:-translate-x-full",
                    !animReady && "sidebar-no-anim"
                )}
            >
                <div className="flex h-14 shrink-0 items-center justify-between pl-1.5 pr-1 rail:justify-center rail:px-0">
                    <Link
                        href={NETWORKS[network].home}
                        onClick={closeDrawer}
                        aria-label={`Liquid Terminal ${NETWORKS[network].label} home`}
                        aria-current={pathname === NETWORKS[network].home ? "page" : undefined}
                        className="focus-ring flex items-center gap-2.5 rounded-control text-[16px] font-semibold tracking-tight text-text-primary"
                    >
                        <LiquidMark size={26} decorative className="shrink-0" />
                        <span className="rail:hidden">Liquid Terminal</span>
                    </Link>
                    <button
                        ref={closeButtonRef}
                        type="button"
                        onClick={onClose}
                        aria-label="Close the menu"
                        className="focus-ring grid h-10 w-10 place-items-center rounded-control text-text-secondary hover:bg-surface hover:text-text-primary min-[761px]:hidden"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                <NetworkSwitch onNavigate={closeDrawer} />
                <SearchTrigger variant="menu" className="mt-2 max-[760px]:h-10" />

                {/* The only part that scrolls; the fade says there is more below. */}
                <div className="scrollbar-brand -mx-1.5 mt-3 min-h-0 flex-1 overflow-y-auto px-1.5 pb-2 pt-1 [mask-image:linear-gradient(180deg,black_calc(100%-20px),transparent)]">
                    <nav aria-label="Sections">
                        <ul>{sections.map((item) => renderLine(item, "section"))}</ul>
                    </nav>
                    <p className="mb-1 mt-3 px-2.5 text-[12px] leading-4 text-text-tertiary rail:hidden">Tools</p>
                    <nav aria-label="Tools" className="rail:mt-3 rail:border-t rail:border-border-subtle rail:pt-3">
                        <ul>{tools.map((item) => renderLine(item, "tool"))}</ul>
                    </nav>
                </div>

                <SponsorCard onNavigate={closeDrawer} />

                {/* Rail / full toggle: only where both exist (from 1181 px; below, the rail is forced). */}
                <button
                    type="button"
                    onClick={toggleCollapsed}
                    aria-label={isCollapsed ? "Expand the menu" : "Collapse the menu"}
                    title={isCollapsed ? "Expand the menu" : "Collapse the menu"}
                    className="focus-ring mt-2 hidden h-8 shrink-0 items-center gap-3 rounded-panel px-2.5 text-[13px] text-text-tertiary transition-colors hover:bg-surface hover:text-text-primary min-[1181px]:flex rail:justify-center rail:px-0"
                >
                    {isCollapsed ? <PanelLeftOpen className="h-4 w-4 shrink-0" /> : <PanelLeftClose className="h-4 w-4 shrink-0" />}
                    <span className="rail:hidden">Collapse the menu</span>
                </button>
            </aside>
        </>
    )
}
