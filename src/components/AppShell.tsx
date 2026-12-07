"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { usePathname } from "next/navigation";
import { Sidebar } from "@/components/Sidebar";
import { ExplorerSearchBar } from "@/components/explorer/ExplorerSearchBar";
import { DonatePrompt } from "@/components/common";
import { SectionBand } from "@/components/socle/SectionBand";
import { TopBar } from "@/components/socle/TopBar";
import { HlNamesPrompt } from "@/components/names/HlNamesPrompt";
import { useWindowSize } from "@/hooks/use-window-size";
import { useSidebarUi } from "@/store/use-sidebar-ui";
import { isFlushPath } from "@/lib/sidebar-config";
// Direct paths (not the barrels): the barrels also re-export the lazy-loaded
// tour / widget, which would pull them back into the shell.
import { OnboardingGate } from "@/components/onboarding/OnboardingGate";
import { MissionsGate } from "@/components/missions/MissionsGate";
import { SectionTutorialHost } from "@/components/socle/tutorial/SectionTutorialHost";
import { cn } from "@/lib/utils";

/**
 * Interactive frame of the app routes (sidebar, top bar, tab bar, mobile menu). The
 * `(app)` layout is a server component that renders it; static parts come in
 * already rendered through `footer` and `children`.
 */
export function AppShell({ children, footer }: { children: React.ReactNode; footer: React.ReactNode }) {
    const { width } = useWindowSize();
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const { collapsed } = useSidebarUi();
    const [hasMounted, setHasMounted] = useState(false);
    // Transitions stay disabled on first paint so a persisted collapsed
    // state doesn't replay the collapse animation on every page load.
    const [animReady, setAnimReady] = useState(false);

    useEffect(() => {
        setHasMounted(true);
        const t = setTimeout(() => setAnimReady(true), 150);
        return () => clearTimeout(t);
    }, []);

    // The drawer only exists on a phone: growing past it closes it.
    useEffect(() => {
        if (width && width >= 761) {
            setIsSidebarOpen(false);
        }
    }, [width]);

    // Closing the drawer hands the focus back to the button that opened it. The
    // page behind the drawer is inert until it closes, so the focus moves once
    // the drawer is gone from the render, not in the same event.
    const burgerRef = useRef<HTMLButtonElement>(null);
    const restoreFocus = useRef(false);
    const closeDrawer = useCallback(() => {
        restoreFocus.current = true;
        setIsSidebarOpen(false);
    }, []);
    useEffect(() => {
        if (isSidebarOpen || !restoreFocus.current) return;
        restoreFocus.current = false;
        burgerRef.current?.focus();
    }, [isSidebarOpen]);

    // Content offset follows the menu width (64px rail / 240px panel); `data-rail`
    // also drives the menu's own `rail:` styles. Gated on hasMounted so SSR
    // markup matches the first client render.
    const isCollapsed = hasMounted && collapsed;
    // A rebuilt (v2) page lays its own rows out, edge to edge; the others keep the shell's padding.
    const flush = isFlushPath(usePathname());

    return (
        <div data-rail={isCollapsed} className="min-h-screen bg-base text-text-primary font-inter print:bg-transparent">
            {/* First focusable element of the page: jumps over the menu to the content. */}
            <a
                href="#main"
                className="absolute -top-[60px] left-3 z-[100] rounded-control bg-primary-btn px-3 py-2 font-semibold text-primary-btn-fg focus:top-3 print:hidden"
            >
                Skip to content
            </a>

            <Sidebar isOpen={isSidebarOpen} onClose={closeDrawer} />

            {/* While the drawer is open the page behind it is out of reach of the keyboard. */}
            <div inert={isSidebarOpen} className={cn(
                "relative z-10 transition-[padding] duration-200 ease-out",
                !animReady && "sidebar-no-anim",
                "pl-16 max-[760px]:pl-0 full:pl-60 print:!pl-0"
            )}>
                <TopBar burgerRef={burgerRef} onOpenMenu={() => setIsSidebarOpen(true)} menuOpen={isSidebarOpen} />
                {/* Tab bar of the pages not yet rebuilt; it stays in view under the top bar. */}
                <SectionBand />

                {/* Mobile SearchBar */}
                <div className="p-2 lg:hidden print:hidden">
                    <ExplorerSearchBar placeholder="Search..." />
                </div>

                <main id="main" tabIndex={-1} className={cn("max-w-[1600px] mx-auto overflow-x-clip outline-none print:p-0", flush ? "p-0" : "px-6 py-8 space-y-8")}>
                    {children}
                </main>

                <div className="print:hidden">{footer}</div>
            </div>

            <OnboardingGate />
            <SectionTutorialHost />
            <MissionsGate />
            {/* The Cmd+K palette is mounted once in the root layout. */}
            <DonatePrompt />
            <HlNamesPrompt />
        </div>
    );
}
