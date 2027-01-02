"use client";

import * as React from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Copy, Check, ExternalLink } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { truncateAddress } from "@/lib/formatters/numberFormatting";
import { useHlName } from "@/services/names";

// Loaded only by an address that asks for it: the many legacy uses of this component pay nothing.
const TrackButton = dynamic(() => import("@/components/socle/TrackButton").then((m) => m.TrackButton), { ssr: false });

interface AddressDisplayProps extends React.HTMLAttributes<HTMLDivElement> {
    address: string;
    truncate?: boolean;
    showCopy?: boolean;
    showExternalLink?: boolean;
    href?: string;
    /** `href` points off-site (block explorer…): open it in a new tab. */
    external?: boolean;
    className?: string;
    copyMessage?: string;
    label?: React.ReactNode;
    externalLinkHref?: string;
    /** Forwarded to the internal `<Link>`; `false` for long lists of rows. */
    prefetch?: boolean;
    /** Adds the track button (`TrackButton`, icon form) after the copy button. Off by default: nothing changes without it. */
    trackable?: boolean;
}

export function AddressDisplay({
    address,
    truncate = true,
    showCopy = true,
    showExternalLink = false,
    href,
    external = false,
    className,
    copyMessage = "Address copied to clipboard",
    label,
    externalLinkHref,
    prefetch,
    trackable = false,
    ...props
}: AddressDisplayProps) {
    const [copied, setCopied] = React.useState(false);

    const handleCopy = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (!address) return;
        navigator.clipboard.writeText(address);
        setCopied(true);
        toast.success(copyMessage);
        setTimeout(() => setCopied(false), 2000);
    };

    const safeAddress = address || "";
    // A .hl name (Hyperliquid Names) reads better than a truncated hex address.
    const hlName = useHlName(label ? null : safeAddress);
    const displayAddress = hlName ?? (truncate ? truncateAddress(safeAddress) : safeAddress);
    const linkHref = href || `/explorer/address/${safeAddress}`;

    return (
        <div className={cn("inline-flex items-center gap-1.5", className)} {...props}>
            {external ? (
                <a
                    href={linkHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mono text-brand hover:text-brand-hover transition-colors"
                    onClick={(e) => e.stopPropagation()}
                    title={hlName ? safeAddress : undefined}
                >
                    {label || displayAddress}
                </a>
            ) : (
                <Link
                    href={linkHref}
                    prefetch={prefetch}
                    className="mono text-brand hover:text-brand-hover transition-colors"
                    onClick={(e) => e.stopPropagation()}
                    title={hlName ? safeAddress : undefined}
                >
                    {label || displayAddress}
                </Link>
            )}

            {showCopy && (
                <button
                    onClick={handleCopy}
                    className="group p-0.5 rounded-md hover:bg-surface-2 transition-colors"
                    aria-label="Copy address"
                >
                    {copied ? (
                        <Check className="h-3 w-3 text-success" />
                    ) : (
                        <Copy className="h-3 w-3 text-text-tertiary group-hover:text-text-primary transition-colors" />
                    )}
                </button>
            )}

            {trackable && safeAddress && <TrackButton address={safeAddress} />}

            {showExternalLink && (
                externalLinkHref ? (
                    <Link
                        href={externalLinkHref}
                        className="text-text-tertiary hover:text-text-primary transition-colors p-0.5 rounded-md hover:bg-surface-2"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <ExternalLink className="h-3 w-3" />
                    </Link>
                ) : (
                    <a
                        href={`https://app.hyperliquid.xyz/explorer/address/${address}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-text-tertiary hover:text-text-primary transition-colors p-0.5 rounded-md hover:bg-surface-2"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <ExternalLink className="h-3 w-3" />
                    </a>
                )
            )}
        </div>
    );
}
