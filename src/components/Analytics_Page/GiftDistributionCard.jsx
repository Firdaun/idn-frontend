import { useState, useMemo, useRef, useEffect } from 'react';
import { ResponsiveContainer, ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, Brush, Cell, LabelList, Rectangle } from 'recharts';
import { UserAvatar, GiftItemsProfile } from './UserAvatar';
import { formatAxisTime, formatAxisTimeSecond } from '../../../utils/analyticsHelpers';

const getUserNameColor = (idx) => {
    if (idx === 0) return '#fde68a';
    if (idx === 1) return '#bfdbfe';
    if (idx === 2) return '#e9d5ff';
    if (idx < 10) return '#a5f3fc';
    if (idx < 25) return '#99f6e4';
    return '#e2e8f0';
}

function useScrollThumbs() {
    const containerRef = useRef(null);
    const vThumbRef = useRef(null);
    const hThumbRef = useRef(null);
    const timerRef = useRef(null);

    const update = () => {
        const el = containerRef.current;
        if (!el) return;

        const v = vThumbRef.current;
        if (v) {
            const { scrollTop, scrollHeight, clientHeight } = el;
            if (scrollHeight > clientHeight) {
                const thumbH = Math.max(24, (clientHeight / scrollHeight) * clientHeight);
                const maxScrollTop = scrollHeight - clientHeight;
                const top = (scrollTop / maxScrollTop) * (clientHeight - thumbH);
                v.style.height = `${thumbH}px`;
                v.style.transform = `translateY(${top}px)`;
                v.style.opacity = '1';
            } else {
                v.style.opacity = '0';
            }
        }

        const h = hThumbRef.current;
        if (h) {
            const { scrollLeft, scrollWidth, clientWidth } = el;
            if (scrollWidth > clientWidth) {
                const thumbW = Math.max(24, (clientWidth / scrollWidth) * clientWidth);
                const maxScrollLeft = scrollWidth - clientWidth;
                const left = (scrollLeft / maxScrollLeft) * (clientWidth - thumbW);
                h.style.width = `${thumbW}px`;
                h.style.transform = `translateX(${left}px)`;
                h.style.opacity = '1';
            } else {
                h.style.opacity = '0';
            }
        }

        clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
            if (vThumbRef.current) vThumbRef.current.style.opacity = '0';
            if (hThumbRef.current) hThumbRef.current.style.opacity = '0';
        }, 600);
    };

    useEffect(() => () => clearTimeout(timerRef.current), []);

    return { containerRef, vThumbRef, hThumbRef, onScroll: update, refresh: update };
}

const DONOR_GIFT_MIN_SPACING_PX = 40;
const CHART_Y_AXES_WIDTH_PX = 120;

function isInsideRechartsBrush(target) {
    return (
        typeof Element !== 'undefined' &&
        target instanceof Element &&
        Boolean(target.closest('.recharts-brush'))
    );
}

function isValidImageUrl(url) {
    if (typeof url !== 'string' || !url.trim()) return false;

    try {
        const parsed = new URL(url);

        return (
            parsed.protocol === 'http:' ||
            parsed.protocol === 'https:'
        );
    } catch {
        return false;
    }
}

function getSnapshotKey(entry, index) {
    const value = entry?.snapshotIndex;

    return (
        value !== null &&
        value !== undefined &&
        value !== '' &&
        Number.isFinite(Number(value))
    )
        ? Number(value)
        : index;
}

function normalizeGifterGifts(rawGifts) {
    if (!Array.isArray(rawGifts) || rawGifts.length === 0) return [];
    return rawGifts.map((g) => ({
        name: g.name || g.giftName || 'Gift',
        iconUrl: g.iconUrl || g.giftIconUrl || '',
        count: Number(g.count || g.totalCount || g.quantity || 1),
        totalGold: Number(g.totalGold || g.gold || 0),
        totalIdr: Number(g.totalIdr || g.idr || 0)
    }));
}

const handleGiftsWheel = (e) => {
    const el = e.currentTarget;
    if (el.scrollWidth > el.clientWidth) {
        if (Math.abs(e.deltaX) === 0 && Math.abs(e.deltaY) > 0) {
            const atStart = el.scrollLeft <= 0 && e.deltaY < 0;
            const atEnd = el.scrollLeft + el.clientWidth >= el.scrollWidth - 1 && e.deltaY > 0;
            if (!atStart && !atEnd) {
                el.scrollLeft += e.deltaY;
            }
        }
    }
};

function GiftItemBadge({ gift }) {
    const [imgFailed, setImgFailed] = useState(false);
    const hasValidUrl = isValidImageUrl(gift.iconUrl) && !imgFailed;
    const count = Number(gift.count || 1);

    const tooltip = `${gift.name}${count > 1 ? ` (${count}x)` : ''}${gift.totalGold ? ` • ${Number(gift.totalGold).toLocaleString('id-ID')} Gold` : ''}`;

    return (
        <div
            title={tooltip}
            className="h-6.25 flex items-center gap-1.5 bg-zinc-950/80 hover:bg-zinc-800/90 border border-zinc-800/80 hover:border-zinc-700/80 rounded-md px-1.5 shrink-0 transition select-none group/item shadow-sm cursor-pointer"
        >
            {hasValidUrl ? (
                <img
                    src={gift.iconUrl}
                    alt={gift.name}
                    className="w-5.5 h-5.5 object-contain shrink-0"
                    loading="lazy"
                    onError={() => setImgFailed(true)}
                />
            ) : (
                <span className="text-sm leading-none">🎁</span>
            )}
            <span className="text-[10px] font-bold text-amber-400 bg-amber-400/10 px-1 py-0.5 rounded leading-none shrink-0">
                x{count}
            </span>
        </div>
    );
}
export default function GiftDistributionCard({
    giftData,
    isLoading = false,
    isLive = false,
    streamerName = ''
}) {
    const [previewAvatar, setPreviewAvatar] = useState(null);
    const [selectedSnapshot, setSelectedSnapshot] = useState(null)
    const [expandedGifts, setExpandedGift] = useState(new Set());

    const [chartWidth, setChartWidth] = useState(0);
    const chartContainerRef = useRef(null);

    const [isBrushInteraction, setIsBrushInteraction] = useState(false);
    const isBrushDraggingRef = useRef(false);

    const handleChartMouseDownCapture = (event) => {
        const isBrush = isInsideRechartsBrush(event.target);

        isBrushDraggingRef.current = isBrush;
        if (isBrush) {
            setIsBrushInteraction(true)
        }
    };

    const handleChartMouseMoveCapture = (event) => {
        const isBrush = isInsideRechartsBrush(event.target);
        const shouldSuppress = isBrush || isBrushDraggingRef.current
        setIsBrushInteraction(shouldSuppress);
    };

    useEffect(() => {
        const handleWindowMouseUp = (event) => {
            isBrushDraggingRef.current = false;

            setIsBrushInteraction(
                isInsideRechartsBrush(event.target)
            )
        };

        window.addEventListener('mouseup', handleWindowMouseUp);

        return () => {
            window.removeEventListener('mouseup', handleWindowMouseUp);
        };
    }, []);

    useEffect(() => {
        const element = chartContainerRef.current;
        if (!element) return;

        const observer = new ResizeObserver((entries) => {
            const nextWidth = Math.round(
                entries[0].contentRect.width
            );

            setChartWidth((prev) =>
                prev === nextWidth ? prev : nextWidth
            );
        });

        observer.observe(element);

        return () => observer.disconnect();
    }, [isLoading, isLive]);

    useEffect(() => {
        if (!previewAvatar) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') setPreviewAvatar(null);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [previewAvatar]);

    const topDonor = useScrollThumbs();
    const topGift = useScrollThumbs();

    useEffect(() => {
        topDonor.refresh();
        topGift.refresh();
    }, [giftData]);

    const [brushRange, setBrushRange] = useState(null);
    const [selectedDonor, setSelectedDonor] = useState(null);
    const [isDonorHighlightActive, setIsDonorHighlightActive] = useState(false);
    const brushTimerRef = useRef(null);
    const chartSectionRef = useRef(null);
    const scrollFallbackTimerRef = useRef(null);

    const handleBrushChange = (range) => {
        if (
            !Number.isInteger(range?.startIndex) ||
            !Number.isInteger(range?.endIndex)
        ) {
            return;
        }

        const nextRange = {
            startIndex: range.startIndex,
            endIndex: range.endIndex
        };

        clearTimeout(brushTimerRef.current);

        brushTimerRef.current = setTimeout(() => {
            setBrushRange(prev => {
                if (
                    prev?.startIndex === nextRange.startIndex &&
                    prev?.endIndex === nextRange.endIndex
                ) {
                    return prev;
                }

                return nextRange;
            });
        }, 300);
    };

    useEffect(() => {
        setSelectedDonor(null);
        setIsDonorHighlightActive(false);
        setBrushRange(null);
    }, [giftData]);

    useEffect(() => () => {
        clearTimeout(scrollFallbackTimerRef.current);
        clearTimeout(brushTimerRef.current);
    }, []);

    const isDonorMatch = (entry, donor) => {
        if (!entry || !donor) return false;
        if (donor.userUuid && entry.userUuid) return entry.userUuid === donor.userUuid;
        return entry.userName === donor.userName;
    };

    const handleSelectDonor = (gifter) => {
        const isSame = selectedDonor && isDonorMatch(selectedDonor, gifter);
        if (isSame) {
            clearTimeout(scrollFallbackTimerRef.current);
            setSelectedDonor(null);
            setIsDonorHighlightActive(false);
            return;
        }

        setSelectedDonor({ userUuid: gifter.userUuid, userName: gifter.userName });
        setIsDonorHighlightActive(false);

        const targetEl = chartSectionRef.current;
        if (!targetEl) {
            setIsDonorHighlightActive(true);
            return;
        }

        let done = false;
        const activate = () => {
            if (done) return;
            done = true;
            window.removeEventListener('scrollend', activate);
            clearTimeout(scrollFallbackTimerRef.current);
            setIsDonorHighlightActive(true);
        };

        const rect = targetEl.getBoundingClientRect();
        const isAlreadyVisible = rect.top >= 40 && rect.bottom <= window.innerHeight - 20;

        if (isAlreadyVisible) {
            activate();
            return;
        }

        if ('onscrollend' in window) {
            window.addEventListener('scrollend', activate, { once: true });
        }
        scrollFallbackTimerRef.current = setTimeout(activate, 600);

        targetEl.scrollIntoView({
            behavior: 'smooth',
            block: 'center'
        });
    };

    const chartTimeline = useMemo(() => {
        const rawTimeline = giftData?.timeline || [];
        if (!selectedDonor || !isDonorHighlightActive) return rawTimeline;

        return rawTimeline.map((item) => {
            const gifters = Array.isArray(item.gifters) ? item.gifters : [];
            const matched = gifters.filter((g) => isDonorMatch(g, selectedDonor));
            if (matched.length === 0) {
                return {
                    ...item,
                    hasSelectedDonor: false,
                    donorGifts: []
                };
            }

            const grouped = new Map();
            matched.forEach((g) => {
                const key = g.giftName;
                const existing = grouped.get(key);
                if (existing) {
                    existing.count += 1;
                } else {
                    grouped.set(key, {
                        name: key,
                        iconUrl: g.giftIconUrl,
                        count: 1
                    });
                }
            });

            return {
                ...item,
                hasSelectedDonor: true,
                donorGifts: [...grouped.values()]
            };
        });
    }, [giftData?.timeline, selectedDonor, isDonorHighlightActive]);

    const sortedGifters = useMemo(() => {
        const list = selectedSnapshot?.payload?.gifters ?? [];
        return [...list].sort((a, b) => b.gold - a.gold);
    }, [selectedSnapshot]);

    const lastTimelineIndex = Math.max(0, chartTimeline.length - 1);
    const visibleStartIndex = Math.min(Math.max(0, brushRange?.startIndex ?? 0), lastTimelineIndex);
    const visibleEndIndex = Math.min(Math.max(visibleStartIndex, brushRange?.endIndex ?? lastTimelineIndex), lastTimelineIndex);
    const visiblePointCount = chartTimeline.length > 0 ? visibleEndIndex - visibleStartIndex + 1 : 0;

    const chartPlotWidth = Math.max(
        0,
        chartWidth - CHART_Y_AXES_WIDTH_PX
    );

    const pointSpacing = visiblePointCount > 0
        ? chartPlotWidth / visiblePointCount
        : 0;

    const giftLabelsBySnapshotIndex = useMemo(() => {
        const labels = new Map();

        chartTimeline.forEach((entry, index) => {
            const key = getSnapshotKey(entry, index);

            labels.set(
                key,
                (entry.donorGifts || []).map(gift => ({ ...gift }))
            );
        });

        if (
            !selectedDonor ||
            !isDonorHighlightActive ||
            pointSpacing <= 0 ||
            pointSpacing >= DONOR_GIFT_MIN_SPACING_PX
        ) {
            return labels;
        }

        const visibleEntries = chartTimeline.slice(
            visibleStartIndex,
            visibleEndIndex + 1
        );

        visibleEntries.forEach((entry, offset) => {
            const index = visibleStartIndex + offset;

            labels.set(getSnapshotKey(entry, index), []);
        });

        const occurrencesByGift = new Map();

        visibleEntries.forEach((entry, offset) => {
            const index = visibleStartIndex + offset;
            const snapshotKey = getSnapshotKey(entry, index);

            (entry.donorGifts || []).forEach(gift => {
                const giftKey = String(gift.name || 'Gift').trim().toLowerCase();

                if (!occurrencesByGift.has(giftKey)) {
                    occurrencesByGift.set(giftKey, []);
                }

                occurrencesByGift.get(giftKey).push({
                    gift,
                    snapshotKey,
                    index
                });
            });
        });

        const addGift = (snapshotKey, gift) => {
            const current = labels.get(snapshotKey) || [];

            current.push(gift);
            labels.set(snapshotKey, current);
        };

        for (const occurrences of occurrencesByGift.values()) {
            occurrences.sort(
                (a, b) => a.index - b.index
            );

            let group = [];

            const flushGroup = () => {
                if (group.length === 0) return;
                const middle = group[Math.floor((group.length - 1) / 2)];

                const mergedGift = {
                    ...middle.gift,
                    count: group.reduce((total, item) => total + Math.max(1, Number(item.gift.count) || 1), 0),
                    iconUrl: group.find(item => item.gift.iconUrl)?.gift.iconUrl || middle.gift.iconUrl || '',
                    totalGold: group.reduce((total, item) => total + Number(item.gift.totalGold || 0), 0),
                    totalIdr: group.reduce((total, item) => total + Number(item.gift.totalIdr || 0), 0)
                };

                addGift(middle.snapshotKey, mergedGift);

                group = [];
            };

            for (const occurrence of occurrences) {
                if (group.length === 0) {
                    group.push(occurrence);
                    continue;
                }

                const firstIndex = group[0].index;
                const previousIndex = group[group.length - 1].index;

                const gapPx = (occurrence.index - previousIndex) * pointSpacing;
                const spanPx = (occurrence.index - firstIndex) * pointSpacing;

                const canMerge =
                    gapPx < DONOR_GIFT_MIN_SPACING_PX &&
                    spanPx < DONOR_GIFT_MIN_SPACING_PX;

                if (canMerge) {
                    group.push(occurrence);
                } else {
                    flushGroup();
                    group.push(occurrence);
                }
            }

            flushGroup();
        }

        return labels;
    }, [chartTimeline, selectedDonor, isDonorHighlightActive, visibleStartIndex, visibleEndIndex, visiblePointCount, pointSpacing]);

    // Format Rupiah
    const formatIdr = (val) => {
        return `Rp ${Number(val || 0).toLocaleString('id-ID')}`;
    };

    // Format angka
    const formatNumber = (val) => {
        return Number(val || 0).toLocaleString('id-ID');
    };

    const toggleGiftExpand = (giftName) => {
        setExpandedGift((prev) => {
            const next = new Set(prev)

            if (next.has(giftName)) {
                next.delete(giftName)
            } else {
                next.add(giftName)
            }
            return next
        });
    };

    const top1Gifter = giftData?.topGifters[0];
    const top2Gifter = giftData?.topGifters[1];
    const top3Gifter = giftData?.topGifters[2];

    const top1Gift = giftData?.topGifts[0];
    const top2Gift = giftData?.topGifts[1];
    const top3Gift = giftData?.topGifts[2];

    // Loading State
    if (isLoading) {
        return (
            <div className="bg-zinc-900/40 border border-zinc-800/50 rounded-xl p-4 lg:p-6 space-y-6 animate-pulse">
                <div className="flex justify-between items-center">
                    <div className="h-6 w-56 bg-zinc-800 rounded-lg"></div>
                    <div className="h-6 w-32 bg-zinc-800 rounded-full"></div>
                </div>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="h-20 bg-zinc-800/60 rounded-xl"></div>
                    <div className="h-20 bg-zinc-800/60 rounded-xl"></div>
                    <div className="h-20 bg-zinc-800/60 rounded-xl"></div>
                    <div className="h-20 bg-zinc-800/60 rounded-xl"></div>
                </div>
                <div className="h-64 bg-zinc-800/40 rounded-xl"></div>
            </div>
        );
    }

    // Empty State
    if (isLive) {
        return (
            <div className="bg-zinc-900/40 border border-zinc-800/50 rounded-xl p-6 text-center text-zinc-400 space-y-3">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium border bg-amber-500/10 border-amber-500/20 text-amber-400">
                    <span>🎁
                        Distribusi Donasi & Pola Gift
                    </span>
                </div>
                <div>
                    <p className="text-zinc-200 font-medium text-sm">🔴 Siaran Sedang Berlangsung</p>
                    <p className="text-xs text-zinc-400 mt-1 max-w-md mx-auto">
                        Data distribusi donasi & pola gift sedang dikumpulkan secara langsung dan akan otomatis tersedia setelah sesi siaran ini selesai.
                    </p>
                </div>
                {!giftData || !giftData.totalGiftCount && (
                    <div>
                        <p className="text-zinc-200 font-medium text-sm">Belum Ada Riwayat Gift pada Sesi Ini</p>
                        <p className="text-xs text-zinc-500 mt-1 max-w-md mx-auto">
                            Data grafik distribusi gift dan pola donasi akan otomatis tercatat saat ada penonton yang mengirimkan virtual gift.
                        </p>
                    </div>
                )}
            </div>
        );
    }

    const {
        totalGold = 0,
        totalIdr = 0,
        totalGiftCount = 0,
        averageGoldPerMinute = 0,
        pattern = '',
        patternDescription = '',
        phases = {},
        peakMoment = null,
        timeline = []
    } = giftData;

    return (
        <div className="bg-zinc-900/40 border border-zinc-800/50 rounded-xl p-4 space-y-3">
            {/* Header Bagian */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800/60 pb-3">
                <div className="flex items-center gap-2.5">
                    <span className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-500 text-lg flex items-center justify-center">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-gift preview-icon"><path d="M12 7v14" /><path d="M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8" /><path d="M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5" /><rect x="3" y="7" width="18" height="4" rx="1" /></svg>
                    </span>
                    <div>
                        <h3 className="text-base sm:text-lg font-bold text-zinc-100 flex items-center gap-2">
                            Distribusi Donasi & Pola Gift
                            <span className="text-xs font-normal text-zinc-400">
                                • {streamerName || giftData.streamerName}
                            </span>
                        </h3>
                        <p className="text-xs text-zinc-400">
                            Analisis lonjakan gift, kurva akumulasi, dan segmentasi fase donasi penonton
                        </p>
                    </div>
                </div>

                {pattern && (
                    <div className="self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-linear-to-r from-amber-500/15 to-orange-500/15 border border-amber-500/30 text-amber-500 shadow-sm">
                        <span className="text-amber-500 "><svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-zap preview-icon"><path d="M15.914 4a1.5 1.5 0 0 0-2.474-1.561l-9 9A1.5 1.5 0 0 0 5.5 14h4.002a.5.5 0 0 1 .471.666L8.086 20a1.5 1.5 0 0 0 2.475 1.56l9-9A1.5 1.5 0 0 0 18.5 10h-3.997a.5.5 0 0 1-.472-.667z" /></svg></span>
                        <span className="font-semibold">{pattern}</span>
                    </div>
                )}
            </div>

            {/* 4 Kartu KPI Utama */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                {/* Total Gold */}
                <div className="bg-zinc-950/50 border border-zinc-800/60 rounded-xl p-3 relative overflow-hidden group hover:border-amber-500/40 transition">
                    <div className="absolute top-0 right-0 w-16 h-16 bg-amber-500/5 rounded-full blur-xl pointer-events-none"></div>
                    <span className="text-[11px] sm:text-xs text-zinc-400 font-medium">Total Gold Masuk</span>
                    <div className="flex items-baseline gap-1.5">
                        <span className="text-xl sm:text-2xl font-bold text-amber-500">
                            {formatNumber(totalGold)}
                        </span>
                        <span className="text-xs text-amber-500/80 font-medium">Gold</span>
                    </div>
                    <span className="text-[11px] text-zinc-500 block">
                        Saldo virtual yang diterima
                    </span>
                </div>

                {/* Estimasi Rupiah */}
                <div className="bg-zinc-950/50 border border-zinc-800/60 rounded-xl p-3 relative overflow-hidden group hover:border-emerald-500/40 transition">
                    <div className="absolute top-0 right-0 w-16 h-16 bg-emerald-500/5 rounded-full blur-xl pointer-events-none"></div>
                    <span className="text-[11px] sm:text-xs text-zinc-400 font-medium">Estimasi Rupiah (IDR)</span>
                    <div className="flex items-baseline gap-1.5">
                        <span className="text-xl sm:text-2xl font-bold text-emerald-400">
                            {formatIdr(totalIdr)}
                        </span>
                    </div>
                    <span className="text-[11px] text-zinc-500 block">
                        Kurs IDN ~Rp 2.500 / Gold
                    </span>
                </div>

                {/* Kecepatan Donasi */}
                <div className="bg-zinc-950/50 border border-zinc-800/60 rounded-xl p-3 relative overflow-hidden group hover:border-cyan-500/40 transition">
                    <div className="absolute top-0 right-0 w-16 h-16 bg-cyan-500/5 rounded-full blur-xl pointer-events-none"></div>
                    <span className="text-[11px] sm:text-xs text-zinc-400 font-medium">Laju Donasi (Velocity)</span>
                    <div className="flex items-baseline gap-1.5">
                        <span className="text-xl sm:text-2xl font-bold text-cyan-400">
                            {averageGoldPerMinute}
                        </span>
                        <span className="text-xs text-cyan-400/80 font-medium">Gold / mnt</span>
                    </div>
                    <span className="text-[11px] text-zinc-500 block">
                        Rata-rata intensitas saweran
                    </span>
                </div>

                {/* Total Item Gift */}
                <div className="bg-zinc-950/50 border border-zinc-800/60 rounded-xl p-3 relative overflow-hidden group hover:border-purple-500/40 transition">
                    <div className="absolute top-0 right-0 w-16 h-16 bg-purple-500/5 rounded-full blur-xl pointer-events-none"></div>
                    <span className="text-[11px] sm:text-xs text-zinc-400 font-medium">Total Gift Dikirim</span>
                    <div className="flex items-baseline gap-1.5">
                        <span className="text-xl sm:text-2xl font-bold text-purple-400">
                            {formatNumber(totalGiftCount)}
                        </span>
                        <span className="text-xs text-purple-400/80 font-medium">Item</span>
                    </div>
                    <span className="text-[11px] text-zinc-500 block">
                        Total {giftData.durationMinutes || 0} menit siaran
                    </span>
                </div>
            </div>

            {/* Pattern Description & Peak Moment Box */}
            <div className="bg-linear-to-r from-amber-500/10 via-zinc-900/60 to-zinc-900/40 border border-amber-500/20 rounded-xl p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="space-y-1">
                    <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-amber-500 uppercase tracking-wider">
                            Analisis Pola Perilaku
                        </span>
                    </div>
                    <p className="text-sm text-zinc-200 leading-relaxed">
                        {patternDescription || 'Pola donasi terpantau seimbang di sepanjang siaran.'}
                    </p>
                </div>

                {peakMoment && (
                    <div className="shrink-0 bg-zinc-900/90 border border-amber-500/30 rounded-xl p-3 flex items-center gap-3 shadow-md">
                        <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-500 text-base">
                            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-flame preview-icon"><path d="M12 3q1 4 4 6.5t3 5.5a1 1 0 0 1-14 0 5 5 0 0 1 1-3 1 1 0 0 0 5 0c0-2-1.5-3-1.5-5q0-2 2.5-4" /></svg>
                        </div>
                        <div>
                            <span className="text-[11px] text-zinc-400 font-medium block">
                                Momen Donasi Paling Deras
                            </span>
                            <div className="flex items-center gap-2">
                                <span className="text-xs font-semibold text-white">
                                    Pukul {peakMoment.timeLabel}
                                </span>
                                <span className="text-xs font-bold text-amber-500">
                                    ({formatNumber(peakMoment.gold)} Gold • {formatIdr(peakMoment.idr)})
                                </span>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Segmented Phase Bar (Fase Siaran: Opening, Main, Closing) */}
            {phases && (phases.opening || phases.main || phases.closing) && (
                <div className="space-y-3 bg-zinc-950/40 border border-zinc-800/40 rounded-xl p-3">
                    <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-zinc-300">
                            Distribusi Berdasarkan 3 Fase Siaran
                        </span>
                        <span className="text-[11px] text-zinc-500">
                            Proporsi donasi di awal, tengah, dan akhir
                        </span>
                    </div>

                    {/* Progress Bar Multi-Segment */}
                    <div className="w-full h-3 rounded-full overflow-hidden bg-zinc-800/70 flex p-0.5 gap-0.5">
                        {phases.opening && (
                            <div
                                style={{ width: `${Math.max(4, phases.opening.percentage)}%` }}
                                className="h-full bg-purple-500 rounded-l-full transition-all duration-500 relative group"
                                title={`Awal: ${phases.opening.percentage}% (${phases.opening.gold} Gold)`}
                            />
                        )}
                        {phases.main && (
                            <div
                                style={{ width: `${Math.max(4, phases.main.percentage)}%` }}
                                className="h-full bg-blue-500 transition-all duration-500 relative group"
                                title={`Tengah: ${phases.main.percentage}% (${phases.main.gold} Gold)`}
                            />
                        )}
                        {phases.closing && (
                            <div
                                style={{ width: `${Math.max(4, phases.closing.percentage)}%` }}
                                className="h-full bg-amber-500 rounded-r-full transition-all duration-500 relative group"
                                title={`Akhir: ${phases.closing.percentage}% (${phases.closing.gold} Gold)`}
                            />
                        )}
                    </div>

                    {/* 3 Detail Cards per Fase */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {/* Awal (Opening) */}
                        {phases.opening && (
                            <div className="bg-zinc-900/60 border border-purple-500/20 rounded-xl p-3 flex flex-col justify-between">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-semibold text-purple-500 flex items-center gap-1.5">
                                        <span className="w-2 h-2 rounded-full bg-purple-500"></span>
                                        Awal (0 - 25%)
                                    </span>
                                    <span className="text-xs font-bold text-zinc-200">
                                        {phases.opening.percentage}%
                                    </span>
                                </div>
                                <div className="flex items-baseline justify-between text-xs">
                                    <span className="text-zinc-400">{formatNumber(phases.opening.gold)} Gold</span>
                                    <span className="text-zinc-500">{formatIdr(phases.opening.idr)}</span>
                                </div>
                                <span className="text-[11px] text-zinc-500 mt-0.5">
                                    {phases.opening.giftCount} gift terkirim
                                </span>
                            </div>
                        )}

                        {/* Tengah (Main) */}
                        {phases.main && (
                            <div className="bg-zinc-900/60 border border-blue-500/20 rounded-xl p-3 flex flex-col justify-between">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-semibold text-blue-500 flex items-center gap-1.5">
                                        <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                                        Tengah (25 - 75%)
                                    </span>
                                    <span className="text-xs font-bold text-zinc-200">
                                        {phases.main.percentage}%
                                    </span>
                                </div>
                                <div className="flex items-baseline justify-between text-xs mt-1">
                                    <span className="text-zinc-400">{formatNumber(phases.main.gold)} Gold</span>
                                    <span className="text-zinc-500">{formatIdr(phases.main.idr)}</span>
                                </div>
                                <span className="text-[11px] text-zinc-500">
                                    {phases.main.giftCount} gift terkirim
                                </span>
                            </div>
                        )}

                        {/* Akhir (Closing) */}
                        {phases.closing && (
                            <div className="bg-zinc-900/60 border border-amber-500/20 rounded-xl p-3 flex flex-col justify-between">
                                <div className="flex items-center justify-between">
                                    <span className="text-xs font-semibold text-amber-500 flex items-center gap-1.5">
                                        <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                                        Akhir (75 - 100%)
                                    </span>
                                    <span className="text-xs font-bold text-zinc-200">
                                        {phases.closing.percentage}%
                                    </span>
                                </div>
                                <div className="flex items-baseline justify-between text-xs mt-1">
                                    <span className="text-zinc-400">{formatNumber(phases.closing.gold)} Gold</span>
                                    <span className="text-zinc-500">{formatIdr(phases.closing.idr)}</span>
                                </div>
                                <span className="text-[11px] text-zinc-500">
                                    {phases.closing.giftCount} gift terkirim
                                </span>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Grafik Time-Series: Lonjakan Donasi (Bar) & Akumulasi (Line) */}
            <div ref={chartSectionRef} className="scroll-mt-24">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-semibold text-zinc-200 flex items-center gap-1.5">
                            <svg xmlns="http://www.w3.org/2000/svg" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#f59e0b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-chart-line preview-icon"><path d="M3 3v16a2 2 0 0 0 2 2h16" /><path d="m19 9-5 5-4-4-3 3" /></svg>
                            <span>Kurva Saweran & Akumulasi Sepanjang Siaran</span>
                        </span>
                        {selectedDonor && (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-amber-500/15 border border-amber-500/30 text-amber-300">
                                <span>Filter: {selectedDonor.userName}</span>
                                <button
                                    type="button"
                                    onClick={() => {
                                        clearTimeout(scrollFallbackTimerRef.current);
                                        setSelectedDonor(null);
                                        setIsDonorHighlightActive(false);
                                    }}
                                    className="text-amber-400 hover:text-white cursor-pointer font-bold leading-none"
                                    title="Hapus filter donatur"
                                >
                                    ×
                                </button>
                            </span>
                        )}
                    </div>
                    <div className="flex items-center gap-4 text-xs">
                        <div className="flex items-center gap-1.5">
                            <span className="w-3 h-3 rounded-sm bg-amber-500"></span>
                            <span className="text-zinc-400">Lonjakan Gold (Per 30s)</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                            <span className="w-3 h-0.5 bg-emerald-400"></span>
                            <span className="text-zinc-400">Akumulasi Gold</span>
                        </div>
                    </div>
                </div>

                <div ref={chartContainerRef} onMouseDownCapture={handleChartMouseDownCapture} onMouseMoveCapture={handleChartMouseMoveCapture} className="h-116.25 w-full bg-zinc-950/40 rounded-xl">
                    <ResponsiveContainer width="100%" height="100%">
                        <ComposedChart
                            key={timeline.length > 25 ? 'with-brush' : 'without-brush'}
                            data={chartTimeline}
                            margin={{ top: 100, right: 0, left: 0, bottom: 0 }}
                        >
                            <defs>
                                <linearGradient id="goldBarGradient" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#f59e0b" stopOpacity={0.9} />
                                    <stop offset="100%" stopColor="#d97706" stopOpacity={0.5} />
                                </linearGradient>
                            </defs>
                            <XAxis
                                dataKey="timestamp"
                                scale="point"
                                tick={{ fill: '#a1a1aa', fontSize: 11 }}
                                stroke="#27272a"
                                tickFormatter={formatAxisTime}
                            />
                            {/* Y-Axis Kiri: Lonjakan Gold */}
                            <YAxis
                                yAxisId="left"
                                tick={{ fill: '#f59e0b', fontSize: 11 }}
                                axisLine={false}
                                tickLine={false}
                                tickFormatter={(val) => `${val}g`}
                            />
                            {/* Y-Axis Kanan: Akumulasi Gold */}
                            <YAxis
                                yAxisId="right"
                                orientation="right"
                                tick={{ fill: '#34d399', fontSize: 11 }}
                                axisLine={false}
                                tickLine={false}
                                tickFormatter={(val) => `${val}g`}
                            />

                            <Tooltip
                                isAnimationActive={false}
                                offset={15}
                                cursor={isBrushInteraction ? false : { stroke: '#3f3f46', strokeWidth: 1, strokeDasharray: '3 3' }}
                                content={({ active, payload, label }) => {
                                    if (isBrushInteraction || !active || !payload || !payload.length) return null;
                                    const data = payload[0].payload;
                                    const sortedItems = [...data.gifters].sort((a, b) => Number(b.gold || 0) - Number(a.gold || 0))

                                    return (
                                        <div className="bg-zinc-900/95 border border-zinc-700/80 rounded-xl p-3 shadow-2xl backdrop-blur-md text-xs space-y-2 max-w-xs">
                                            <div className="flex items-center justify-between border-b border-zinc-800 pb-1.5">
                                                <span className="font-bold text-zinc-100">
                                                    Pukul {formatAxisTimeSecond(label)}
                                                </span>
                                                <span className="text-[11px] text-zinc-400">
                                                    {data.messageCount} chat
                                                </span>
                                            </div>

                                            <div className="space-y-1">
                                                <div className="flex justify-between">
                                                    <span className="text-zinc-400">Saweran Waktu Ini:</span>
                                                    <span className="font-bold text-amber-400">
                                                        {formatNumber(data.gold)} Gold ({formatIdr(data.idr)})
                                                    </span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span className="text-zinc-400">Akumulasi Total:</span>
                                                    <span className="font-bold text-emerald-400">
                                                        {formatNumber(data.cumulativeGold)} Gold
                                                    </span>
                                                </div>
                                            </div>

                                            {Array.isArray(data.gifters) && data.gifters.length > 0 && (
                                                <div className="border-t border-zinc-800/80 pt-2 space-y-1.5">
                                                    <span className="text-[10px] uppercase font-bold text-zinc-400 tracking-wider block">
                                                        Gift Masuk ({data.gifters.length}):
                                                    </span>
                                                    <div className="space-y-1.5 pr-1">
                                                        {sortedItems.map((g, idx) => {
                                                            const isSelected = Boolean(
                                                                isDonorHighlightActive &&
                                                                selectedDonor &&
                                                                isDonorMatch(g, selectedDonor)
                                                            );
                                                            const isDimmed =
                                                                isDonorHighlightActive &&
                                                                selectedDonor &&
                                                                !isSelected;
                                                            return (
                                                                <div key={idx} className="flex items-center justify-between gap-2">
                                                                    <div className="flex items-center gap-1.5 min-w-0">
                                                                        {g.giftIconUrl ? (
                                                                            <img
                                                                                src={g.giftIconUrl}
                                                                                alt={g.giftName}
                                                                                className={`w-4 h-4 object-contain shrink-0 ${isSelected ? 'opacity-100' : isDimmed ? 'opacity-30' : 'opacity-100'}`}
                                                                            />
                                                                        ) : (
                                                                            <span>🎁</span>
                                                                        )}
                                                                        <span className={`${isSelected ? 'text-zinc-200' : isDimmed ? 'text-zinc-200 opacity-40' : 'text-zinc-200'}`}>
                                                                            {g.userName}
                                                                        </span>
                                                                    </div>
                                                                    <span className={`text-amber-400 font-semibold shrink-0 ${isSelected ? 'opacity-100' : isDimmed ? 'opacity-30' : 'opacity-100'}`}>
                                                                        +{g.gold}g
                                                                    </span>
                                                                </div>
                                                            )
                                                        })}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                }}
                            />

                            {/* Batang Donasi Masuk */}
                            <Bar
                                yAxisId="left"
                                dataKey="gold"
                                name="Gold"
                                fill="url(#goldBarGradient)"
                                radius={[4, 4, 0, 0]}
                                maxBarSize={30}
                                isAnimationActive={false}
                                shape={(props) => {
                                    const isDimmed =
                                        isDonorHighlightActive &&
                                        selectedDonor &&
                                        !props.payload?.hasSelectedDonor;

                                    return (
                                        <Rectangle
                                            {...props}
                                            fillOpacity={isDimmed ? 0.15 : 1}
                                        />
                                    );
                                }}
                            >
                                <LabelList
                                    dataKey="snapshotIndex"
                                    position="top"
                                    content={(props) => {
                                        if (!isDonorHighlightActive || !selectedDonor) return null;
                                        const { x, y, width, value } = props;

                                        const items = giftLabelsBySnapshotIndex.get(Number(value)) || [];
                                        if (items.length === 0) return null;
                                        const iconSize = 25;
                                        const rowGap = 0;
                                        const totalHeight = items.length * iconSize + (items.length - 1) * rowGap;
                                        const startY = y - totalHeight - 4;
                                        const centerX = x + width / 2;

                                        return (
                                            <g pointerEvents="none">
                                                {items.map((gift, gIdx) => {
                                                    const itemY = startY + gIdx * (iconSize + rowGap);
                                                    const hasCount = gift.count > 1;
                                                    const imgX = hasCount ? centerX - iconSize + 2 : centerX - iconSize / 2;
                                                    return (
                                                        <g key={`${gift.name}-${gIdx}`}>
                                                            {isValidImageUrl(gift.iconUrl) ? (
                                                                <image
                                                                    href={gift.iconUrl}
                                                                    x={imgX}
                                                                    y={itemY}
                                                                    width={iconSize}
                                                                    height={iconSize}
                                                                    preserveAspectRatio="xMidYMid meet"
                                                                />
                                                            ) : (
                                                                <text
                                                                    x={imgX + iconSize / 2}
                                                                    y={itemY + 13}
                                                                    textAnchor="middle"
                                                                    fontSize={12}
                                                                >
                                                                    🎁
                                                                </text>
                                                            )}
                                                            {hasCount && (
                                                                <text
                                                                    x={imgX + iconSize + 1}
                                                                    y={itemY + 13}
                                                                    fill="#fde68a"
                                                                    fontSize={10}
                                                                    fontWeight="bold"
                                                                    style={{ paintOrder: 'stroke', stroke: '#09090b', strokeWidth: 3 }}
                                                                >
                                                                    x{gift.count}
                                                                </text>
                                                            )}
                                                        </g>
                                                    );
                                                })}
                                            </g>
                                        );
                                    }}
                                />
                            </Bar>

                            {/* Garis Akumulasi */}
                            <Line
                                yAxisId="right"
                                type="monotone"
                                dataKey="cumulativeGold"
                                name="Akumulasi Gold"
                                stroke="#10b981"
                                strokeWidth={2.5}
                                dot={false}
                                isAnimationActive={true}
                                activeDot={isBrushInteraction ? false : {
                                    cursor: 'pointer',
                                    r: 5,
                                    fill: '#10b981',
                                    stroke: '#064e3b',
                                    strokeWidth: 2,
                                    onClick: (_e, payload) => setSelectedSnapshot(payload),
                                }}
                            />

                            {timeline.length > 25 && (
                                <Brush
                                    dataKey="timeLabel"
                                    height={24}
                                    stroke="#3f3f46"
                                    fill="#18181b"
                                    travellerWidth={8}
                                    className="text-xs"
                                    onChange={handleBrushChange}
                                />
                            )}
                        </ComposedChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* Titik Terpilih Detail Inspector (Muncul jika bar/titik diklik) */}
            {selectedSnapshot?.payload && (
                <div className="bg-zinc-950/70 border border-amber-500/30 rounded-xl p-3 space-y-3 animate-in fade-in">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <span className="text-amber-500 flex items-center gap-1 font-bold text-sm">
                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-search preview-icon"><path d="m21 21-4.34-4.34" /><circle cx="11" cy="11" r="8" /></svg>
                                <p>Detail Momen Pukul {selectedSnapshot.payload.timeLabel}</p>
                            </span>
                            <span className="text-xs text-zinc-400">
                                • {selectedSnapshot.payload.gold} Gold ({selectedSnapshot.payload.idr.toLocaleString('id-ID')})
                            </span>
                        </div>
                        <button
                            onClick={() => setSelectedSnapshot(null)}
                            className="text-xs text-zinc-500 hover:text-zinc-300 cursor-pointer"
                        >
                            Tutup
                        </button>
                    </div>

                    {selectedSnapshot.payload.gifters && selectedSnapshot.payload.gifters.length > 0 ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                            {sortedGifters.map((g, idx) => (
                                <div
                                    key={idx}
                                    className="bg-zinc-900/80 border border-zinc-800 rounded-lg p-2.5 flex items-center gap-2.5"
                                >
                                    <UserAvatar
                                        user={{ userName: g.userName, userAvatar: g.userAvatar }}
                                        sizeClass="w-8 h-8 text-xs"
                                    />
                                    <div className="min-w-0 flex-1">
                                        <p className="text-xs font-semibold text-zinc-200 truncate">
                                            {g.userName}
                                        </p>
                                        <div className="flex items-center gap-1.5 text-[11px] text-zinc-400">
                                            {g.giftIconUrl && (
                                                <img src={g.giftIconUrl} alt={g.giftName} className="w-3.5 h-3.5 object-contain" />
                                            )}
                                            <span className="truncate">{g.giftName}</span>
                                            <span>•</span>
                                            <span className="text-amber-500 font-semibold">{g.gold} Gold</span>
                                        </div>
                                    </div>
                                    <span
                                        className="shrink-0 self-center flex items-center gap-1 text-xs text-zinc-400 tabular-nums"
                                        title="Waktu saweran"
                                    >
                                        <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                                            <line x1="22" y1="2" x2="11" y2="13" />
                                            <polygon points="22 2 15 22 11 13 2 9 22 2" />
                                        </svg>
                                        {formatAxisTimeSecond(g.createdAt)}
                                    </span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="text-xs text-zinc-500">
                            Tidak ada donasi gift yang tercatat pada interval 30 detik ini.
                        </p>
                    )}
                </div>
            )}

            {/* Grid Bawah: Top Donatur & Gift Terfavorit */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                {/* Kolom Kiri: Top Donatur (Sultan Siaran) */}
                <div className="bg-zinc-950/40 border border-zinc-800/40 rounded-xl p-3 space-y-2.5">
                    <div className="flex items-center justify-between border-b border-zinc-800/60 pb-2.5">
                        <span className="text-xs font-bold text-zinc-200 uppercase tracking-wider flex items-center gap-1.5">
                            <span className='h-4 w-4'>
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
                                    <rect width="256" height="256" fill="none" />
                                    <circle cx="128" cy="52" r="20" fill="none" stroke="#f59e0b" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" />
                                    <circle cx="220" cy="80" r="20" fill="none" stroke="#f59e0b" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" />
                                    <circle cx="36" cy="80" r="20" fill="none" stroke="#f59e0b" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" />
                                    <polyline points="120.02 70.35 88 144 48.61 95.52" fill="none" stroke="#f59e0b" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" />
                                    <polyline points="207.39 95.52 168 144 135.98 70.35" fill="none" stroke="#f59e0b" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" />
                                    <path d="M39.29,99.73l15.6,93.59A8,8,0,0,0,62.78,200H193.22a8,8,0,0,0,7.89-6.68l15.6-93.59" fill="none" stroke="#f59e0b" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" />
                                </svg>
                            </span>
                            <span>Top Donatur (Sultan Siaran)</span>
                        </span>
                        <span className="text-[11px] text-zinc-500">
                            {(giftData?.topGifters || []).length} Donatur Teratas
                        </span>
                    </div>

                    <div className="bg-zinc-950/40 border border-zinc-800/40 rounded-lg px-2 py-5">
                        <h4 className="text-xs uppercase tracking-wider text-zinc-400 font-semibold text-center mb-7 flex items-center justify-center gap-1.5">
                            <span className='h-4 w-4'>
                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
                                    <rect width="256" height="256" fill="none" />
                                    <circle cx="128" cy="52" r="20" fill="none" stroke="#f59e0b" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" />
                                    <circle cx="220" cy="80" r="20" fill="none" stroke="#f59e0b" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" />
                                    <circle cx="36" cy="80" r="20" fill="none" stroke="#f59e0b" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" />
                                    <polyline points="120.02 70.35 88 144 48.61 95.52" fill="none" stroke="#f59e0b" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" />
                                    <polyline points="207.39 95.52 168 144 135.98 70.35" fill="none" stroke="#f59e0b" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" />
                                    <path d="M39.29,99.73l15.6,93.59A8,8,0,0,0,62.78,200H193.22a8,8,0,0,0,7.89-6.68l15.6-93.59" fill="none" stroke="#f59e0b" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" />
                                </svg>
                            </span>
                            <span>Top 3 Donatur Gift</span>
                        </h4>

                        <div className="grid grid-cols-3 gap-2 sm:gap-4 items-end max-w-lg mx-auto">
                            {/* Rank 2 (Silver) */}
                            {top2Gifter ? (
                                <div className="flex flex-col items-center text-center p-3 rounded-xl bg-linear-to-b from-blue-500/15 border border-blue-500/40 shadow-blue-500/10 shadow-xl relative group cursor-default hover:shadow-blue-500/15 duration-300">
                                    <div className="absolute -top-3 px-2 py-0.5 rounded-full bg-blue-500 text-black text-[11px] font-bold flex items-center gap-1">
                                        <span className='h-4 w-4'><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="192" r="40" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M128,152l82.72-37.6a9,9,0,0,0,5.28-8.2V57a9,9,0,0,0-9-9H49a9,9,0,0,0-9,9v49.2a9,9,0,0,0,5.28,8.2Z" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><line x1="168" y1="48" x2="168" y2="133.82" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><line x1="88" y1="48" x2="88" y2="133.82" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span> #2
                                    </div>
                                    <div className="mt-1">
                                        <button type='button' onClick={() => {
                                            if (top2Gifter?.userAvatar) {
                                                setPreviewAvatar({
                                                    url: top2Gifter.userAvatar,
                                                    name: top2Gifter.userName
                                                })
                                            }
                                        }}
                                            className={`rounded-full ${top2Gifter?.userAvatar ? 'cursor-pointer hover:scale-105 transition-transform' : 'cursor-default'}`}
                                            title={top2Gifter?.userAvatar ? 'Lihat foto profil' : undefined}>

                                            <UserAvatar user={top2Gifter} sizeClass="w-12 h-12 sm:w-14 sm:h-14 text-sm" borderClass="shadow-blue-500/30 shadow-lg ring-2 ring-blue-500/30" />
                                        </button>
                                    </div>
                                    <span className="font-semibold text-xs sm:text-sm text-blue-200 mt-2 truncate max-w-full" title={top2Gifter.userName}>
                                        {top2Gifter.userName}
                                    </span>
                                    <div className="text-xs sm:text-sm text-amber-500 font-bold mt-0.5 flex items-center justify-center gap-1">
                                        <img className='w-5' src="https://connect.idn.media/my-account/assets/images/idn-gold/gold-card.svg" alt="GOLD" />
                                        <span>{Number(top2Gifter.totalGold).toLocaleString('id-ID')}</span>
                                        <span className="text-[11px] font-normal text-zinc-400">Gold</span>
                                    </div>
                                    <span className="text-[11px] text-zinc-400">
                                        Rp {top2Gifter.totalIdr.toLocaleString('id-ID')}
                                    </span>
                                </div>
                            ) : <div />}

                            {/* Rank 1 (Gold - Taller) */}
                            {top1Gifter ? (
                                <div className="flex flex-col items-center text-center p-3.5 sm:p-4 rounded-xl bg-linear-to-b from-amber-500/15 border border-amber-500/40 shadow-amber-500/10 shadow-xl relative -translate-y-2 group hover:shadow-amber-500/15 duration-300">
                                    <div className="absolute -top-3.5 px-2.5 py-0.5 rounded-full bg-amber-500 text-black text-[11px] font-extrabold flex items-center gap-1">
                                        <span className='h-4 w-4'><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="52" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="220" cy="80" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="36" cy="80" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="120.02 70.35 88 144 48.61 95.52" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="207.39 95.52 168 144 135.98 70.35" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M39.29,99.73l15.6,93.59A8,8,0,0,0,62.78,200H193.22a8,8,0,0,0,7.89-6.68l15.6-93.59" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span> #1
                                    </div>
                                    <div className="mt-1 relative">
                                        <button type='button' onClick={() => {
                                            if (top1Gifter?.userAvatar) {
                                                setPreviewAvatar({
                                                    url: top1Gifter.userAvatar,
                                                    name: top1Gifter.userName
                                                })
                                            }
                                        }}
                                            className={`rounded-full ${top1Gifter?.userAvatar ? 'cursor-pointer hover:scale-105 transition-transform' : 'cursor-default'}`}
                                            title={top1Gifter?.userAvatar ? 'Lihat foto profil' : undefined}>
                                            <UserAvatar user={top1Gifter} sizeClass="w-14 h-14 sm:w-16 sm:h-16 text-base" borderClass="shadow-amber-500/30 shadow-lg ring-2 ring-amber-500/30" />
                                        </button>
                                    </div>
                                    <span className="font-bold text-xs sm:text-sm text-amber-200 mt-2 truncate max-w-full" title={top1Gifter.userName}>
                                        {top1Gifter.userName}
                                    </span>
                                    <div className="text-xs sm:text-sm text-amber-500 font-extrabold mt-0.5 flex items-center justify-center gap-1">
                                        <img className='w-5' src="https://connect.idn.media/my-account/assets/images/idn-gold/gold-card.svg" alt="GOLD" />
                                        <span>{Number(top1Gifter.totalGold).toLocaleString('id-ID')}</span>
                                        <span className="text-[11px] font-normal text-amber-500/80">Gold</span>
                                    </div>
                                    <span className="text-[11px] text-zinc-400">
                                        Rp {top1Gifter.totalIdr.toLocaleString('id-ID')}
                                    </span>
                                </div>

                            ) : <div />}

                            {/* Rank 3 (Bronze) */}
                            {top3Gifter ? (
                                <div className="flex flex-col items-center text-center p-3 rounded-xl bg-linear-to-b from-purple-500/15 border border-purple-500/40 shadow-purple-500/10 shadow-xl relative group cursor-default hover:shadow-purple-500/15 duration-300">
                                    <div className="absolute -top-3 px-2 py-0.5 rounded-full bg-purple-500 text-black text-[11px] font-bold flex items-center gap-1">
                                        <span className='h-4 w-4'><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="96" r="80" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="128" cy="96" r="48" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="176 160 176 240 127.99 216 80 240 80 160.01" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span> #3
                                    </div>
                                    <div className="mt-1">
                                        <button type='button' onClick={() => {
                                            if (top3Gifter?.userAvatar) {
                                                setPreviewAvatar({
                                                    url: top3Gifter.userAvatar,
                                                    name: top3Gifter.userName
                                                })
                                            }
                                        }}
                                            className={`rounded-full ${top3Gifter?.userAvatar ? 'cursor-pointer hover:scale-105 transition-transform' : 'cursor-default'}`}
                                            title={top3Gifter?.userAvatar ? 'Lihat foto profil' : undefined}>
                                            <UserAvatar user={top3Gifter} sizeClass="w-12 h-12 sm:w-14 sm:h-14 text-sm" borderClass="shadow-purple-500/30 shadow-lg ring-2 ring-purple-500/30" />
                                        </button>
                                    </div>
                                    <span className="font-semibold text-xs sm:text-sm text-purple-200 mt-2 truncate max-w-full" title={top3Gifter.userName}>
                                        {top3Gifter.userName}
                                    </span>
                                    <div className="text-xs sm:text-sm text-amber-500 font-bold mt-0.5 flex items-center justify-center gap-1">
                                        <img className='w-5' src="https://connect.idn.media/my-account/assets/images/idn-gold/gold-card.svg" alt="GOLD" />
                                        <span>{Number(top3Gifter.totalGold).toLocaleString('id-ID')}</span>
                                        <span className="text-[11px] font-normal text-zinc-400">Gold</span>
                                    </div>
                                    <span className="text-[11px] text-zinc-400">
                                        Rp {top3Gifter.totalIdr.toLocaleString('id-ID')}
                                    </span>
                                </div>
                            ) : <div />}
                        </div>
                    </div>

                    <div className='relative'>
                        <div
                            ref={topDonor.containerRef}
                            onScroll={topDonor.onScroll}
                            className="max-h-96 overflow-auto no-scrollbar"
                        >
                            {Array.isArray(giftData?.topGifters) && giftData.topGifters.length > 0 ? (
                                <div className="space-y-2">
                                    {giftData.topGifters.map((gifter, idx) => {
                                        let rankBadge
                                        idx === 0 ? rankBadge = <span className='text-amber-500'><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="52" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="220" cy="80" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="36" cy="80" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="120.02 70.35 88 144 48.61 95.52" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="207.39 95.52 168 144 135.98 70.35" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M39.29,99.73l15.6,93.59A8,8,0,0,0,62.78,200H193.22a8,8,0,0,0,7.89-6.68l15.6-93.59" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span> :
                                            idx === 1 ? rankBadge = <span className='text-blue-500'><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="192" r="40" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M128,152l82.72-37.6a9,9,0,0,0,5.28-8.2V57a9,9,0,0,0-9-9H49a9,9,0,0,0-9,9v49.2a9,9,0,0,0,5.28,8.2Z" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><line x1="168" y1="48" x2="168" y2="133.82" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><line x1="88" y1="48" x2="88" y2="133.82" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span> :
                                                idx === 2 ? rankBadge = <span className='text-purple-500'><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="96" r="80" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="128" cy="96" r="48" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="176 160 176 240 127.99 216 80 240 80 160.01" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span> :
                                                    rankBadge = `#${idx + 1}`;

                                        const gifts = normalizeGifterGifts(gifter.gifts)
                                        const isSelected = selectedDonor && isDonorMatch(selectedDonor, gifter);

                                        return (
                                            <div
                                                key={gifter.userUuid || idx}
                                                onClick={() => handleSelectDonor(gifter)}
                                                title="Klik untuk menyorot gift donatur ini di grafik"
                                                className={`h-15.5 border rounded-lg px-2.5 flex items-center justify-between gap-2.5 sm:gap-3 transition cursor-pointer ${isSelected
                                                    ? 'bg-amber-500/10 border-amber-500/50 hover:bg-amber-500/15'
                                                    : 'bg-zinc-900/40 hover:bg-zinc-900/80 border-zinc-800/40'
                                                    }`}
                                            >
                                                {/* Kolom Kiri: Profil & Peringkat Donatur */}
                                                <div className="flex items-center gap-2.5 min-w-0 w-32 sm:w-40 md:w-44 shrink-0">
                                                    <span className="font-bold h-4 w-4 text-[12px] text-zinc-400">
                                                        {rankBadge}
                                                    </span>
                                                    {/* <UserAvatar user={gifter} sizeClass="w-8 h-8 text-xs" /> */}
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            if (gifter?.userAvatar) {
                                                                setPreviewAvatar({
                                                                    url: gifter.userAvatar,
                                                                    name: gifter.giftName
                                                                });
                                                            }
                                                        }}
                                                        className={`shrink-0 ${gifter?.userAvatar ? 'cursor-pointer hover:scale-110 transition-transform' : 'cursor-default'}`}
                                                        title={gifter?.userAvatar ? 'Lihat icon gifter' : undefined}
                                                    >
                                                        <UserAvatar user={gifter} sizeClass="w-9 h-9" />
                                                    </button>
                                                    <div className="min-w-0 flex-1">
                                                        <p style={{ color: getUserNameColor(idx) }} className="text-xs font-semibold text-zinc-200 truncate" title={gifter.userName}>
                                                            {gifter.userName}
                                                        </p>
                                                        <span className="text-[11px] text-zinc-500 block truncate">
                                                            {gifter.giftCount}x kirim gift
                                                        </span>
                                                    </div>
                                                </div>

                                                {/* Kolom Tengah: List Item Gift yang Dikirim (Maks 2 Baris, Scroll Horizontal) */}
                                                <div
                                                    className="flex-1 min-w-0 overflow-x-auto custom-scrollbar py-0.5 px-1"
                                                    onWheel={handleGiftsWheel}
                                                >
                                                    {gifts.length > 0 ? (
                                                        <div
                                                            className="grid gap-1 items-center w-max"
                                                            style={{
                                                                gridAutoFlow: 'column',
                                                                gridTemplateRows: gifts.length > 2 ? 'repeat(2, 25px)' : '25px',
                                                                gridAutoColumns: 'max-content'
                                                            }}
                                                        >
                                                            {gifts.map((gift, gIdx) => (
                                                                <GiftItemBadge key={`${gift.name}-${gIdx}`} gift={gift} />
                                                            ))}
                                                        </div>
                                                    ) : null}
                                                </div>

                                                {/* Kolom Kanan: Total Donasi (Gold & Rupiah) */}
                                                <div className="text-right shrink-0">
                                                    <span className="text-xs font-bold text-amber-400 block">
                                                        {Number(gifter.totalGold || 0).toLocaleString('id-ID')} Gold
                                                    </span>
                                                    <span className="text-[11px] text-emerald-400/80">
                                                        {formatIdr(gifter.totalIdr || (gifter.totalGold * 2500))}
                                                    </span>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <p className="text-xs text-zinc-500 text-center py-4">Belum ada donatur yang tercatat.</p>
                            )}
                        </div>
                        <div
                            ref={topDonor.vThumbRef}
                            className="absolute right-0 top-0 w-1 bg-zinc-700 rounded-full pointer-events-none opacity-0 transition-opacity duration-500 ease-out z-20"
                            style={{ height: '0px' }}
                        />

                        <div
                            ref={topDonor.hThumbRef}
                            className="absolute bottom-0 left-0 h-1 bg-zinc-700 rounded-full pointer-events-none opacity-0 transition-opacity duration-500 ease-out z-20"
                            style={{ width: '0px' }}
                        />
                    </div>
                </div>

                {/* Kolom Kanan: Gift Terpopuler (Katalog yang Dikirim) */}
                <div className="bg-zinc-950/40 border border-zinc-800/40 rounded-xl p-3 space-y-2.5">
                    <div className="flex items-center justify-between border-b border-zinc-800/60 pb-2.5">
                        <span className="text-xs font-bold text-zinc-200 uppercase tracking-wider flex items-center gap-1.5">
                            <span className='text-amber-500'><svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-gift preview-icon"><path d="M12 7v14" /><path d="M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8" /><path d="M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5" /><rect x="3" y="7" width="18" height="4" rx="1" /></svg></span>
                            <span>Katalog Gift Terfavorit</span>
                        </span>
                        <span className="text-[11px] text-zinc-500">
                            {(giftData?.topGifts || []).length} Item
                        </span>
                    </div>

                    <div className="bg-zinc-950/40 border border-zinc-800/40 rounded-lg px-2 py-5">
                        <h4 className="text-xs uppercase tracking-wider text-zinc-400 font-semibold text-center mb-7 flex items-center justify-center gap-1.5">
                            <span className='text-amber-500'><svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-gift preview-icon"><path d="M12 7v14" /><path d="M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8" /><path d="M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5" /><rect x="3" y="7" width="18" height="4" rx="1" /></svg></span>
                            <span>Top 3 Gifts</span>
                        </h4>

                        <div className="grid grid-cols-3 gap-2 sm:gap-4 items-end max-w-lg mx-auto">
                            {/* Rank 2 (blue) */}
                            {top2Gift ? (
                                <div className="flex flex-col items-center text-center p-3 rounded-xl bg-linear-to-b from-blue-500/15 border border-blue-500/40 shadow-blue-500/10 shadow-xl relative group cursor-default hover:shadow-blue-500/15 duration-300">
                                    <div className="absolute -top-3 px-2 py-0.5 rounded-full bg-blue-500 text-black text-[11px] font-bold flex items-center gap-1">
                                        <span className='h-4 w-4'><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="192" r="40" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M128,152l82.72-37.6a9,9,0,0,0,5.28-8.2V57a9,9,0,0,0-9-9H49a9,9,0,0,0-9,9v49.2a9,9,0,0,0,5.28,8.2Z" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><line x1="168" y1="48" x2="168" y2="133.82" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><line x1="88" y1="48" x2="88" y2="133.82" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span> #2
                                    </div>
                                    <div className="mt-1">
                                        <button type='button' onClick={() => {
                                            if (top2Gift?.giftIconUrl) {
                                                setPreviewAvatar({
                                                    url: top2Gift.giftIconUrl,
                                                    name: top2Gift.userName
                                                })
                                            }
                                        }}
                                            className={`rounded-full ${top2Gift?.giftIconUrl ? 'cursor-pointer hover:scale-105 transition-transform' : 'cursor-default'}`}
                                            title={top2Gift?.giftIconUrl ? 'Lihat foto profil' : undefined}>
                                            <GiftItemsProfile user={top2Gift} sizeClass="w-12 h-12 sm:w-14 sm:h-14 text-sm" />
                                        </button>
                                    </div>
                                    <span className="font-semibold text-xs sm:text-sm text-blue-200 mt-2 truncate max-w-full" title={top2Gift.giftName}>
                                        {top2Gift.giftName}
                                    </span>
                                    <div className="text-xs sm:text-sm text-amber-500 font-bold mt-0.5 flex items-center justify-center gap-1">
                                        <img className='w-5' src="https://connect.idn.media/my-account/assets/images/idn-gold/gold-card.svg" alt="GOLD" />
                                        <span>{Number(top2Gift.totalGold).toLocaleString('id-ID')}</span>
                                        <span className="text-[11px] font-normal text-zinc-400">Gold</span>
                                    </div>
                                    <span className="text-[11px] text-zinc-400">
                                        Rp {top2Gift.totalIdr.toLocaleString('id-ID')}
                                    </span>
                                </div>
                            ) : <div />}

                            {/* Rank 1 (Gold - Taller) */}
                            {top1Gift ? (
                                <div className="flex flex-col items-center text-center p-3.5 sm:p-4 rounded-xl bg-linear-to-b from-amber-500/15 border border-amber-500/40 shadow-amber-500/10 shadow-xl relative -translate-y-2 group hover:shadow-amber-500/15 duration-300">
                                    <div className="absolute -top-3.5 px-2.5 py-0.5 rounded-full bg-amber-500 text-zinc-950 text-[11px] font-extrabold flex items-center gap-1">
                                        <span className='h-4 w-4'><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="52" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="220" cy="80" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="36" cy="80" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="120.02 70.35 88 144 48.61 95.52" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="207.39 95.52 168 144 135.98 70.35" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M39.29,99.73l15.6,93.59A8,8,0,0,0,62.78,200H193.22a8,8,0,0,0,7.89-6.68l15.6-93.59" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span> #1
                                    </div>
                                    <div className="mt-1 relative">
                                        <button type='button' onClick={() => {
                                            if (top1Gift?.giftIconUrl) {
                                                setPreviewAvatar({
                                                    url: top1Gift.giftIconUrl,
                                                    name: top1Gift.userName
                                                })
                                            }
                                        }}
                                            className={`rounded-full ${top1Gift?.giftIconUrl ? 'cursor-pointer hover:scale-105 transition-transform' : 'cursor-default'}`}
                                            title={top1Gift?.giftIconUrl ? 'Lihat foto profil' : undefined}>
                                            <GiftItemsProfile user={top1Gift} sizeClass="w-16 h-16 text-base" />
                                        </button>
                                    </div>
                                    <span className="font-bold text-sm text-amber-200 mt-2 truncate max-w-full" title={top1Gift.giftName}>
                                        {top1Gift.giftName}
                                    </span>
                                    <div className="text-xs sm:text-sm text-amber-500 font-extrabold mt-0.5 flex items-center justify-center gap-1">
                                        <img loading="lazy" className='w-5' src="https://connect.idn.media/my-account/assets/images/idn-gold/gold-card.svg" alt="GOLD" />
                                        <span>{Number(top1Gift.totalGold || 0).toLocaleString('id-ID')}</span>
                                        <span className="text-[11px] font-normal text-amber-500/80">Gold</span>
                                    </div>
                                    <span className="text-[11px] text-zinc-400">
                                        Rp {top1Gift.totalIdr.toLocaleString('id-ID')}
                                    </span>
                                </div>
                            ) : <div />}

                            {/* Rank 3 (purple) */}
                            {top3Gift ? (
                                <div className="flex flex-col items-center text-center p-3 rounded-xl bg-linear-to-b from-purple-500/15 border border-purple-500/40 shadow-purple-500/10 shadow-xl relative group cursor-default hover:shadow-purple-500/15 duration-300">
                                    <div className="absolute -top-3 px-2 py-0.5 rounded-full bg-purple-500 text-black text-[11px] font-bold flex items-center gap-1">
                                        <span className='h-4 w-4'><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="96" r="80" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="128" cy="96" r="48" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="176 160 176 240 127.99 216 80 240 80 160.01" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span> #3
                                    </div>
                                    <div className="mt-1">
                                        <button type='button' onClick={() => {
                                            if (top3Gift?.giftIconUrl) {
                                                setPreviewAvatar({
                                                    url: top3Gift.giftIconUrl,
                                                    name: top3Gift.userName
                                                })
                                            }
                                        }}
                                            className={`rounded-full ${top3Gift?.giftIconUrl ? 'cursor-pointer hover:scale-105 transition-transform' : 'cursor-default'}`}
                                            title={top3Gift?.giftIconUrl ? 'Lihat foto profil' : undefined}>
                                            <GiftItemsProfile user={top3Gift} sizeClass="w-12 h-12 sm:w-14 sm:h-14 text-sm" />
                                        </button>
                                    </div>
                                    <span className="font-semibold text-xs sm:text-sm text-purple-200 mt-2 truncate max-w-full" title={top3Gift.giftName}>
                                        {top3Gift.giftName}
                                    </span>
                                    <div className="text-xs sm:text-sm text-amber-500 font-bold mt-0.5 flex items-center justify-center gap-1">
                                        <img className='w-5' src="https://connect.idn.media/my-account/assets/images/idn-gold/gold-card.svg" alt="GOLD" />
                                        <span>{Number(top3Gift.totalGold).toLocaleString('id-ID')}</span>
                                        <span className="text-[11px] font-normal text-zinc-400">Gold</span>
                                    </div>
                                    <span className="text-[11px] text-zinc-400">
                                        Rp {top3Gift.totalIdr.toLocaleString('id-ID')}
                                    </span>
                                </div>
                            ) : <div />}
                        </div>
                    </div>

                    <div className='relative'>
                        <div
                            ref={topGift.containerRef}
                            onScroll={topGift.onScroll}
                            className="max-h-96 overflow-auto no-scrollbar"
                        >
                            {Array.isArray(giftData?.topGifts) && giftData.topGifts.length > 0 ? (
                                <div className="columns-1 sm:columns-2 gap-2">
                                    {giftData.topGifts.map((gift, idx) => {
                                        const isExpanded = expandedGifts.has(gift.giftName);
                                        let rankBadge
                                        idx === 0 ? rankBadge = <span className=' text-amber-500'><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="52" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="220" cy="80" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="36" cy="80" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="120.02 70.35 88 144 48.61 95.52" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="207.39 95.52 168 144 135.98 70.35" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M39.29,99.73l15.6,93.59A8,8,0,0,0,62.78,200H193.22a8,8,0,0,0,7.89-6.68l15.6-93.59" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span> :
                                            idx === 1 ? rankBadge = <span className=' text-blue-500'><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="192" r="40" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M128,152l82.72-37.6a9,9,0,0,0,5.28-8.2V57a9,9,0,0,0-9-9H49a9,9,0,0,0-9,9v49.2a9,9,0,0,0,5.28,8.2Z" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><line x1="168" y1="48" x2="168" y2="133.82" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><line x1="88" y1="48" x2="88" y2="133.82" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span> :
                                                idx === 2 ? rankBadge = <span className=' text-purple-500'><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="96" r="80" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="128" cy="96" r="48" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="176 160 176 240 127.99 216 80 240 80 160.01" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span> :
                                                    rankBadge = `#${idx + 1}`;
                                        return (
                                            <div
                                                key={gift.giftName}
                                                onClick={() => { toggleGiftExpand(gift.giftName); requestAnimationFrame(topGift.refresh); }}
                                                className={`mb-2 break-inside-avoid flex flex-col rounded-lg p-2.5 cursor-pointer transition-all duration-200 border ${isExpanded
                                                    ? 'bg-zinc-900/90 border-amber-500/50 shadow-lg shadow-amber-500/5 ring-1 ring-amber-500/20'
                                                    : 'bg-zinc-900/40 hover:bg-zinc-900/80 border-zinc-800/60 hover:border-zinc-700/80'
                                                    }`}
                                            >
                                                {/* Baris Utama */}
                                                <div className="flex justify-between w-full items-center">
                                                    <div className="flex items-center gap-2.5 min-w-0">
                                                        <div className="font-bold h-4 w-4 text-[12px] text-zinc-400">
                                                            {rankBadge}
                                                        </div>
                                                        <div className='flex gap-2 items-center'>
                                                            {isValidImageUrl(gift.giftIconUrl) ? (
                                                                <button
                                                                    type="button"
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        if (gift?.giftIconUrl) {
                                                                            setPreviewAvatar({
                                                                                url: gift.giftIconUrl,
                                                                                name: gift.giftName
                                                                            });
                                                                        }
                                                                    }}
                                                                    className={`shrink-0 ${gift?.giftIconUrl ? 'cursor-pointer hover:scale-110 transition-transform' : 'cursor-default'}`}
                                                                    title={gift?.giftIconUrl ? 'Lihat icon gift' : undefined}
                                                                >
                                                                    <GiftItemsProfile user={gift} sizeClass="w-9 h-9 scale-110" />
                                                                </button>
                                                            ) : (
                                                                <div className="text-sm w-9 h-9 flex justify-center items-center scale-130">🎁</div>
                                                            )}
                                                            <div className="min-w-0">
                                                                <p style={{ color: getUserNameColor(idx) }} className={`text-xs font-semibold truncate transition ${isExpanded ? 'text-amber-200' : 'text-zinc-200'}`}>
                                                                    {gift.giftName}
                                                                </p>
                                                                <span className="text-[11px] text-zinc-500">
                                                                    {Number(gift.totalCount || 0).toLocaleString('id-ID')}x dikirim
                                                                </span>
                                                            </div>
                                                        </div>

                                                    </div>

                                                    <div className="flex items-center gap-2 shrink-0">
                                                        <span className="text-xs font-bold text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-md">
                                                            {Number(gift.totalGold || 0).toLocaleString('id-ID')}g
                                                        </span>
                                                        <span className={`text-[10px] text-zinc-400 transition-transform duration-200 ${isExpanded ? 'rotate-180 text-amber-400' : ''
                                                            }`}>
                                                            ▼
                                                        </span>
                                                    </div>
                                                </div>

                                                {/* Detail Melebar ke Bawah (Accordion) */}
                                                {isExpanded && (
                                                    <div className="mt-3 pt-3 border-t border-zinc-800/80 space-y-2 text-xs animate-in fade-in duration-150">
                                                        <div className="grid grid-cols-2 gap-2 bg-zinc-950/60 p-2.5 rounded-lg border border-zinc-800/60">
                                                            <div>
                                                                <span className="text-[10px] uppercase font-medium text-zinc-500 block">Harga Satuan</span>
                                                                <span className="text-xs font-semibold text-zinc-300">
                                                                    {formatIdr(gift.pricePerItemIdr)}
                                                                </span>
                                                            </div>
                                                            <div>
                                                                <span className="text-[10px] uppercase font-medium text-zinc-500 block">Gold Satuan</span>
                                                                <span className="text-xs font-bold text-amber-400">
                                                                    {Number(gift.goldPerItem || 0).toLocaleString('id-ID')} Gold
                                                                </span>
                                                            </div>

                                                            <div className='col-span-2 pt-1.5 border-t border-zinc-900 gap-2 grid grid-cols-2'>
                                                                <div>
                                                                    <span className="text-[10px] uppercase font-medium text-zinc-500 block">Total Perolehan IDR</span>
                                                                    <span className="text-xs font-bold text-emerald-400">
                                                                        {formatIdr(gift.totalIdr)}
                                                                    </span>
                                                                </div>
                                                                <div>
                                                                    <span className="text-[10px] uppercase font-medium text-zinc-500 block">Total Gold</span>
                                                                    <span className="text-xs font-bold text-amber-400">
                                                                        {Number(gift.totalGold || 0).toLocaleString('id-ID')} Gold
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <p className="text-xs text-zinc-500 text-center py-4">Belum ada item yang tercatat.</p>
                            )}
                        </div>
                        <div
                            ref={topGift.vThumbRef}
                            className="absolute right-0 top-0 w-1 bg-zinc-700 rounded-full pointer-events-none opacity-0 transition-opacity duration-500 ease-out z-20"
                            style={{ height: '0px' }}
                        />

                        <div
                            ref={topGift.hThumbRef}
                            className="absolute bottom-0 left-0 h-1 bg-zinc-700 rounded-full pointer-events-none opacity-0 transition-opacity duration-500 ease-out z-20"
                            style={{ width: '0px' }}
                        />
                    </div>
                </div>
            </div>
            {previewAvatar && (
                <div
                    className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
                    onClick={() => setPreviewAvatar(null)}
                >
                    {/* Tombol Close */}
                    <button
                        type="button"
                        onClick={() => setPreviewAvatar(null)}
                        className="absolute top-4 right-4 w-10 h-10 rounded-full bg-zinc-900/80 border border-zinc-700 text-zinc-200 hover:bg-zinc-800 hover:text-white flex items-center justify-center text-xl cursor-pointer transition"
                        title="Tutup"
                    >
                        <span className='-translate-y-0.5'>×</span>
                    </button>

                    {/* Foto Besar */}
                    <div
                        className="flex flex-col items-center gap-3 max-w-[90vw] max-h-[90vh]"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <img
                            src={previewAvatar.url}
                            alt={previewAvatar.name}
                            className="max-w-[90vw] max-h-[80vh]"
                        />
                    </div>
                </div>
            )}
        </div>
    );
}
