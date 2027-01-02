import { useState, useMemo, useEffect, useRef } from 'react';
import TagCanvas from '../../lib/tagcanvas.js';
import { UserAvatar } from './UserAvatar.jsx';

export default function WordCloudCard({ topChatters = [], wordCloud = [], isLoading = false, streamerName = '', isLive = false, onPreviewImage }) {
    const [viewMode, setViewMode] = useState('cloud');
    const [searchQuery, setSearchQuery] = useState('');
    const [cloudShape, setCloudShape] = useState('sphere');
    const [isAutoRotating, setIsAutoRotating] = useState(true);
    const isAutoRotatingRef = useRef(isAutoRotating);
    isAutoRotatingRef.current = isAutoRotating;

    const top1Chatter = topChatters[0];
    const top2Chatter = topChatters[1];
    const top3Chatter = topChatters[2];

    const canvasRef = useRef(null);
    const containerRef = useRef(null);
    const tableContainerRef = useRef(null);
    const vThumbRef = useRef(null);
    const hThumbRef = useRef(null);
    const scrollTimerRef = useRef(null);

    const filteredChatters = useMemo(() => {
        if (!topChatters || !topChatters.length) return [];
        if (!searchQuery.trim()) return topChatters;
        const query = searchQuery.toLowerCase().trim();
        return topChatters.filter(item => (item.userName || '').toLowerCase().includes(query));
    }, [topChatters, searchQuery])

    const maxChatCount = useMemo(() => {
        if (!topChatters || !topChatters.length) return 1;
        return Math.max(...topChatters.map(c => Number(c.count || 0)), 1);
    }, [topChatters])

    const handleTableScroll = () => {
        const el = tableContainerRef.current;
        if (!el) return;

        if (vThumbRef.current) {
            const { scrollTop, scrollHeight, clientHeight } = el;
            if (scrollHeight > clientHeight) {
                const thumbH = Math.max(24, (clientHeight / scrollHeight) * clientHeight);
                const maxScrollTop = scrollHeight - clientHeight;
                const top = (scrollTop / maxScrollTop) * (clientHeight - thumbH);
                vThumbRef.current.style.height = `${thumbH}px`;
                vThumbRef.current.style.transform = `translateY(${top}px)`;
                vThumbRef.current.style.opacity = '1';
            } else {
                vThumbRef.current.style.opacity = '0';
            }
        }

        if (hThumbRef.current) {
            const { scrollLeft, scrollWidth, clientWidth } = el;
            if (scrollWidth > clientWidth) {
                const thumbW = Math.max(24, (clientWidth / scrollWidth) * clientWidth);
                const maxScrollLeft = scrollWidth - clientWidth;
                const left = (scrollLeft / maxScrollLeft) * (clientWidth - thumbW);
                hThumbRef.current.style.width = `${thumbW}px`;
                hThumbRef.current.style.transform = `translateX(${left}px)`;
                hThumbRef.current.style.opacity = '1';
            } else {
                hThumbRef.current.style.opacity = '0';
            }
        }

        clearTimeout(scrollTimerRef.current);
        scrollTimerRef.current = setTimeout(() => {
            if (vThumbRef.current) vThumbRef.current.style.opacity = '0';
            if (hThumbRef.current) hThumbRef.current.style.opacity = '0';
        }, 600);
    };

    useEffect(() => {
        return () => {
            clearTimeout(scrollTimerRef.current);
        };
    }, [viewMode]);

    const filteredWords = useMemo(() => {
        if (!wordCloud || !wordCloud.length) return [];
        if (!searchQuery.trim()) return wordCloud;
        return wordCloud.filter((item) =>
            item.text.toLowerCase().includes(searchQuery.toLowerCase().trim())
        );
    }, [wordCloud, searchQuery]);

    const { minVal, maxVal } = useMemo(() => {
        if (!wordCloud || !wordCloud.length) return { minVal: 0, maxVal: 0 };
        const values = wordCloud.map(w => Number(w.value || 0));
        return {
            minVal: Math.min(...values),
            maxVal: Math.max(...values)
        };
    }, [wordCloud]);

    const topThree = useMemo(() => {
        return wordCloud.slice(0, 3);
    }, [wordCloud]);

    const getWordColor = (idx) => {
        if (idx === 0) return '#f59e0b';
        if (idx === 1) return '#3b82f6';
        if (idx === 2) return '#a855f7';
        if (idx < 10) return '#06b6d4';
        if (idx < 25) return '#14b8a6';
        return '#e2e8f0';
    };

    const getUserNameColor = (idx) => {
        if (idx === 0) return '#fde68a';
        if (idx === 1) return '#bfdbfe';
        if (idx === 2) return '#e9d5ff';
        if (idx < 10) return '#a5f3fc';
        if (idx < 25) return '#99f6e4';
        return '#e2e8f0';
    }

    useEffect(() => {
        if (viewMode !== 'cloud' || !filteredWords || filteredWords.length === 0) return;

        const canvas = canvasRef.current;
        const container = containerRef.current;
        if (!canvas || !container) return;

        let resizeTimer = null;
        let prevWidth = 0;
        let prevHeight = 0;

        const initTagCanvas = (force = false) => {
            const width = Math.floor(canvas.clientWidth);
            const height = Math.floor(canvas.clientHeight);
            if (width <= 0 || height <= 0) return;

            if (!force && prevWidth === width && prevHeight === height && canvas.width === width && canvas.height === height) {
                return;
            }

            prevWidth = width;
            prevHeight = height;
            canvas.width = width;
            canvas.height = height;

            const screenW = typeof window !== 'undefined' ? window.innerWidth : width;
            const isMobile = screenW < 640;
            const isTablet = screenW >= 640 && screenW < 1024;

            const textHeight = isMobile ? 14 : isTablet ? 16 : 18;
            const weightSizeMin = isMobile ? 12 : isTablet ? 15 : 15;
            const weightSizeMax = isMobile ? 22 : isTablet ? 28 : 28;

            try {
                TagCanvas.Start('wordcloud-canvas', 'wordcloud-taglist', {
                    textColour: null,
                    textFont: 'Inter, system-ui, -apple-system, sans-serif',
                    textHeight: textHeight,
                    weight: true,
                    weightMode: 'size',
                    weightFrom: 'data-weight',
                    weightSizeMin: weightSizeMin,
                    weightSizeMax: weightSizeMax,

                    txtOpt: false,
                    hideTags: false,

                    noSelect: true,
                    outlineMethod: 'none',

                    shape: cloudShape,
                    maxSpeed: 0.035,
                    minSpeed: 0.0,
                    initial: isAutoRotatingRef.current ? [0.08, -0.04] : [0, 0],
                    decel: 0.96,
                    depth: 0.7,
                    minBrightness: 0.35,
                    maxBrightness: 1.0,
                    zoom: screenW >= 1280 ? 1.1 : 1,

                    dragControl: true,
                    wheelZoom: false,
                    clickToFront: false,
                    activeCursor: 'grab',
                    fadeIn: 400,
                    animTiming: 'Smooth',
                    padding: 4
                });

                TagCanvas.RotateTag('wordcloud-canvas', {
                    id: 'word-tag-0',
                    lat: 18,
                    lng: -40,
                    time: 0,
                    callback: () => {
                        if (isAutoRotatingRef.current) {
                            TagCanvas.SetSpeed('wordcloud-canvas', [0.08, -0.04]);
                            TagCanvas.Resume('wordcloud-canvas');
                        } else {
                            TagCanvas.SetSpeed('wordcloud-canvas', [0, 0]);
                        }
                    }
                });
            } catch (err) {
                console.warn('TagCanvas initialization:', err);
            }
        };

        const timer = setTimeout(() => initTagCanvas(true), 50);

        const resizeObserver = new ResizeObserver(() => {
            clearTimeout(resizeTimer);
            resizeTimer = setTimeout(() => {
                initTagCanvas(false);
            }, 100);
        });
        resizeObserver.observe(container);

        return () => {
            clearTimeout(timer);
            clearTimeout(resizeTimer);
            resizeObserver.disconnect();
            try {
                TagCanvas.Delete('wordcloud-canvas');
            } catch (e) {
            }
        };
    }, [filteredWords, cloudShape, viewMode]);

    useEffect(() => {
        if (viewMode !== 'cloud' || !isAutoRotating) return;

        const checkInterval = setInterval(() => {
            try {
                const tc = TagCanvas.tc && TagCanvas.tc['wordcloud-canvas'];
                if (!tc) return;

                if (!tc.dragging && !tc.down && !tc.touchState && !tc.fixedAnim) {
                    const isStopped = Math.abs(tc.yaw) < 0.0002 && Math.abs(tc.pitch) < 0.0002;
                    if (isStopped && (tc.initial === null || (tc.initial[0] === 0 && tc.initial[1] === 0) || (!tc.yaw && !tc.pitch))) {
                        TagCanvas.SetSpeed('wordcloud-canvas', [0.08, -0.04]);
                        TagCanvas.Resume('wordcloud-canvas');
                    }
                }
            } catch (e) { }
        }, 150);

        return () => clearInterval(checkInterval);
    }, [viewMode, isAutoRotating]);

    const toggleAutoRotate = () => {
        setIsAutoRotating(prev => {
            const next = !prev;
            try {
                if (next) {
                    TagCanvas.SetSpeed('wordcloud-canvas', [0.08, -0.04]);
                    TagCanvas.Resume('wordcloud-canvas');
                } else {
                    TagCanvas.SetSpeed('wordcloud-canvas', [0, 0]);
                }
            } catch (e) { }
            return next;
        });
    };

    const handleResetPosition = () => {
        try {
            TagCanvas.RotateTag('wordcloud-canvas', {
                id: 'word-tag-0',
                lat: 18,
                lng: -40,
                time: 600,
                callback: () => {
                    if (isAutoRotating) {
                        TagCanvas.SetSpeed('wordcloud-canvas', [0.08, -0.04]);
                        TagCanvas.Resume('wordcloud-canvas');
                    } else {
                        TagCanvas.SetSpeed('wordcloud-canvas', [0, 0]);
                    }
                }
            });
        } catch (e) { }
    };

    if (isLoading) {
        return (
            <div className="bg-zinc-900/40 border border-zinc-800/50 rounded-xl p-4 lg:p-5 flex flex-col h-full space-y-3 animate-pulse">
                {/* Header Skeleton */}
                <div className="flex flex-col md:flex-row lg:flex-col xl:flex-row md:items-center lg:items-start justify-between gap-3 border-b border-zinc-800/80 pb-3">
                    <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                            <div className="h-5 sm:h-6 w-44 sm:w-48 bg-zinc-800 rounded" />
                            <div className="h-4 w-24 bg-zinc-800/70 rounded" />
                        </div>
                        <div className="h-3.5 w-64 sm:w-80 bg-zinc-800/50 rounded" />
                    </div>

                    <div className="flex items-center gap-2 flex-col min-[540px]:flex-row md:flex-col lg:flex-row xl:flex-col lg:w-full xl:w-85">
                        <div className="h-7 w-full min-[540px]:w-[45%] md:w-64.75 lg:w-[90%] xl:w-80 bg-zinc-800/60 rounded-lg" />
                        <div className="h-7 w-full min-[540px]:w-[55%] md:w-64.75 lg:w-full xl:w-80 bg-zinc-800/50 rounded-lg" />
                    </div>
                </div>

                {/* Top 3 & Total Bar Skeleton */}
                <div className="p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800/70 flex items-center justify-between gap-2">
                    <div className="h-6 w-28 bg-zinc-800/80 rounded-lg" />
                    <div className="flex items-center gap-2">
                        <div className="h-6 w-24 bg-zinc-800/60 rounded-lg hidden min-[540px]:block" />
                        <div className="h-6 w-24 bg-zinc-800/60 rounded-lg hidden sm:block" />
                        <div className="h-6 w-24 bg-zinc-800/60 rounded-lg" />
                    </div>
                </div>

                {/* Canvas 3D Skeleton Area */}
                <div
                    style={{ display: 'flex' }}
                    className="relative w-full flex-1 min-h-105 rounded-xl bg-zinc-950/40 border border-zinc-800/60 flex flex-col justify-between overflow-hidden"
                >
                    {/* Cloud Tag Pills Cluster (Simulasi Bola Kata 3D) */}
                    <div className="flex-1 flex flex-col items-center justify-center p-6 my-auto">
                        <div className="flex flex-wrap items-center justify-center gap-2.5 max-w-md">
                            <div className="h-5 w-16 bg-zinc-800/50 rounded-full" />
                            <div className="h-8 w-28 bg-zinc-800/60 rounded-full" />
                            <div className="h-4 w-14 bg-zinc-800/40 rounded-full" />
                            <div className="h-6 w-24 bg-zinc-800/60 rounded-full" />
                            <div className="h-10 w-36 bg-zinc-800/70 rounded-full" />
                            <div className="h-5 w-20 bg-zinc-800/50 rounded-full" />
                            <div className="h-7 w-32 bg-zinc-800/60 rounded-full" />
                            <div className="h-4 w-16 bg-zinc-800/40 rounded-full" />
                            <div className="h-6 w-22 bg-zinc-800/50 rounded-full" />
                            <div className="h-8 w-24 bg-zinc-800/60 rounded-full" />
                            <div className="h-5 w-18 bg-zinc-800/50 rounded-full" />
                            <div className="h-4 w-14 bg-zinc-800/40 rounded-full" />
                            <div className="h-6 w-28 bg-zinc-800/60 rounded-full" />
                        </div>
                    </div>

                    {/* Bottom Toolbar Skeleton */}
                    <div className="w-full shrink-0 flex items-center justify-between flex-wrap gap-2 px-3 py-2 bg-zinc-900/40 border-t border-zinc-800/60">
                        <div className="h-3.5 w-48 sm:w-64 bg-zinc-800/50 rounded" />
                        <div className="flex items-center gap-1.5 ml-auto">
                            <div className="h-6 w-32 bg-zinc-800/50 rounded-lg hidden sm:block" />
                            <div className="h-6 w-16 bg-zinc-800/50 rounded-lg" />
                            <div className="h-6 w-12 bg-zinc-800/50 rounded-lg" />
                        </div>
                    </div>
                </div>
            </div>
        );
    }

    if (!wordCloud || wordCloud.length === 0) {
        return (
            <div className="bg-zinc-900/40 border border-zinc-800/50 rounded-xl p-4 lg:p-5 flex flex-col items-center justify-center text-center h-full min-h-80 select-none">
                <div className="w-12 h-12 rounded-full bg-zinc-800/60 border border-zinc-700/50 flex items-center justify-center text-xl mb-3">
                    💬
                </div>
                {isLive ? (
                    <div>
                        <p className="text-zinc-200 font-medium text-sm">🔴 Siaran Sedang Berlangsung</p>
                        <p className="text-xs text-zinc-400 mt-1 max-w-md mx-auto">
                            Awan kata (50 kata teratas) sedang dianalisis dari riwayat obrolan dan akan otomatis tersedia setelah siaran selesai.
                        </p>
                    </div>
                ) : (
                    <div>
                        <p className="text-zinc-300 font-medium text-sm">Belum ada data topik & kata kunci untuk siaran ini.</p>
                        <p className="text-xs text-zinc-500 mt-1">Data kata terpopuler akan otomatis muncul saat penonton mengirim pesan.</p>
                    </div>
                )}
            </div>
        );
    }

    return (
        <div className="bg-zinc-900/40 border border-zinc-800/50 rounded-xl p-4 lg:p-5 flex flex-col h-full space-y-3">
            <div className="flex flex-col md:flex-row lg:flex-col xl:flex-row md:items-center lg:items-start justify-between gap-3 border-b border-zinc-800/80 pb-3">
                <div className='lg:hidden inline xl:inline'>
                    <div className="flex items-center gap-2">
                        <h3 className="text-sm sm:text-base font-semibold text-zinc-100 flex items-center gap-2">
                            <span className='h-5 w-5'><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><path d="M80,128a80,80,0,1,1,80,80H72A56,56,0,1,1,85.92,97.74" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span>
                            50 Kata Terpopuler
                        </h3>
                        <span className="text-xs text-zinc-400">
                            ({filteredWords.length} kata {streamerName ? `• ${streamerName}` : ''})
                        </span>
                    </div>
                    <p className="text-xs text-zinc-400 mt-0.5">
                        Topik yang paling sering dibicarakan <br /> penonton selama siaran berlangsung
                    </p>
                </div>

                <div className='hidden lg:flex xl:hidden justify-between w-full items-end'>
                    <div>
                        <div className="flex items-center gap-2">
                            <h3 className="text-sm sm:text-base font-semibold text-zinc-100 flex items-center gap-2">
                                <span className='h-5 w-5'><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><path d="M80,128a80,80,0,1,1,80,80H72A56,56,0,1,1,85.92,97.74" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span>
                                50 Kata Terpopuler
                            </h3>
                            <span className="text-xs text-zinc-400">
                                ({filteredWords.length} kata {streamerName ? `• ${streamerName}` : ''})
                            </span>
                        </div>
                        <p className="text-xs text-zinc-400 mt-0.5">
                            Topik yang paling sering dibicarakan <br /> penonton selama siaran berlangsung
                        </p>
                    </div>

                    <div className="relative w-full min-[540px]:w-[45%] md:w-100 lg:w-[50%] xl:w-100">
                        <input
                            type="text"
                            placeholder="Cari kata kunci..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="bg-zinc-900 border rounded-lg px-2.5 py-1.5 text-xs placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600 w-full"
                        />
                        {searchQuery && (
                            <button
                                onClick={() => setSearchQuery('')}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 text-xs cursor-pointer"
                            >
                                ✕
                            </button>
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-3 flex-col min-[540px]:flex-row md:flex-col lg:flex-row xl:flex-col lg:w-full xl:w-100">
                    <div className="relative w-full min-[540px]:w-[45%] md:w-100 lg:hidden xl:inline xl:w-100">
                        <input
                            type="text"
                            placeholder="Cari kata kunci..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="bg-zinc-900 border rounded-lg px-2.5 py-1.5 text-xs placeholder:text-zinc-500 focus:outline-none focus:border-zinc-600 w-full"
                        />
                        {searchQuery && (
                            <button
                                onClick={() => setSearchQuery('')}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 text-xs cursor-pointer"
                            >
                                ✕
                            </button>
                        )}
                    </div>

                    <div className="flex p-0.5 w-full min-[540px]:w-[55%] md:w-100 lg:w-full xl:w-100 rounded-lg bg-zinc-900 border border-zinc-800">
                        <button
                            onClick={() => { setViewMode('cloud'), setIsAutoRotating(true) }}
                            className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer flex justify-center items-center w-full gap-1 ${viewMode === 'cloud'
                                ? 'bg-zinc-800 text-white shadow-sm'
                                : 'text-zinc-400 hover:text-zinc-200'
                                }`}
                        >
                            <span className='h-3.5 w-3.5'><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="128" r="96" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M168,128c0,64-40,96-40,96s-40-32-40-96,40-96,40-96S168,64,168,128Z" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><line x1="37.46" y1="96" x2="218.54" y2="96" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><line x1="37.46" y1="160" x2="218.54" y2="160" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span>
                            Awan Kata 3D
                        </button>
                        <button
                            onClick={() => { setViewMode('list'), setIsAutoRotating(false) }}
                            className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer flex justify-center items-center w-full gap-1 ${viewMode === 'list'
                                ? 'bg-zinc-800 text-white shadow-sm'
                                : 'text-zinc-400 hover:text-zinc-200'
                                }`}
                        >
                            <span className='h-3.5 w-3.5'><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><line x1="96" y1="152" x2="160" y2="152" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><line x1="96" y1="120" x2="160" y2="120" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M160,40h40a8,8,0,0,1,8,8V216a8,8,0,0,1-8,8H56a8,8,0,0,1-8-8V48a8,8,0,0,1,8-8H96" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M88,72V64a40,40,0,0,1,80,0v8Z" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span>
                            Daftar Peringkat
                        </button>
                        <button
                            onClick={() => { setViewMode('chatters'), setIsAutoRotating(false) }}
                            className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer flex justify-center items-center w-full gap-1 ${viewMode === 'chatters'
                                ? 'bg-zinc-800 text-white shadow-sm'
                                : 'text-zinc-400 hover:text-zinc-200'
                                }`}
                        >
                            <span className='h-3.5 w-3.5'><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><line x1="96" y1="224" x2="160" y2="224" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><line x1="128" y1="184" x2="128" y2="224" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M58,128H48A32,32,0,0,1,16,96V80a8,8,0,0,1,8-8H56" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M198,128h10a32,32,0,0,0,32-32V80a8,8,0,0,0-8-8H200" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M56,48H200v63.1c0,39.7-31.75,72.6-71.45,72.9A72,72,0,0,1,56,112Z" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span>
                            chatters teratas
                        </button>
                    </div>
                </div>
            </div>

            {viewMode !== 'chatters' && (
                <div className="gap-2.5 p-2.5 rounded-xl bg-zinc-900/60 border border-zinc-800/70 text-xs">
                    <div className="flex w-full items-stretch min-[540px]:items-center justify-between md:flex-wrap gap-2">
                        <div className='flex flex-col flex-1 justify-evenly'>
                            <div className="flex items-center justify-evenly px-2.5 py-1 w-30 rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-300 font-medium">
                                <span className="text-zinc-500">Total:</span>
                                <span className="text-zinc-100 font-semibold">{wordCloud.length} Kata</span>
                            </div>
                            <p className='text-[11px] text-zinc-400/80 mt-1 min-[540px]:hidden'>Kata kunci yang paling sering disebut penonton</p>
                        </div>

                        {topThree.length > 0 && (
                            <div className="flex w-[40%] min-[540px]:w-[90%] md:w-[70%] items-center justify-end flex-wrap gap-1.5">
                                {topThree.map((item, idx) => {
                                    const rankStyles = [
                                        'border-amber-500/40 bg-amber-500/10 text-amber-500',
                                        'border-slate-400/40 bg-slate-400/10 text-slate-400',
                                        'border-orange-700/40 bg-orange-700/10 text-orange-700'
                                    ];
                                    const medals = [
                                        <svg className='w-4 h-4' xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="52" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="220" cy="80" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="36" cy="80" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="120.02 70.35 88 144 48.61 95.52" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="207.39 95.52 168 144 135.98 70.35" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M39.29,99.73l15.6,93.59A8,8,0,0,0,62.78,200H193.22a8,8,0,0,0,7.89-6.68l15.6-93.59" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg>,
                                        <svg className='w-4 h-4' xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="192" r="40" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M128,152l82.72-37.6a9,9,0,0,0,5.28-8.2V57a9,9,0,0,0-9-9H49a9,9,0,0,0-9,9v49.2a9,9,0,0,0,5.28,8.2Z" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><line x1="168" y1="48" x2="168" y2="133.82" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><line x1="88" y1="48" x2="88" y2="133.82" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg>,
                                        <svg className='w-4 h-4' xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="96" r="80" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="128" cy="96" r="48" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="176 160 176 240 127.99 216 80 240 80 160.01" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg>
                                    ];
                                    return (
                                        <div
                                            key={item.text}
                                            style={{ borderColor: `${getWordColor(idx)}66`, backgroundColor: `${getWordColor(idx)}1A`, color: `${getWordColor(idx)}` }}
                                            className='flex items-center gap-1.5 px-2 py-0.5 rounded-lg border text-xs'
                                        >
                                            <span>{medals[idx]}</span>
                                            <span className="font-semibold text-zinc-100">"{item.text}"</span>
                                            <span className="text-[11px] opacity-80">{Number(item.value).toLocaleString()}x</span>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>
                </div>
            )}

            <div
                id="wordcloud-taglist"
                style={{
                    position: 'absolute',
                    top: '-9999px',
                    left: '-9999px',
                    opacity: 0
                }}
                aria-hidden="true"
            >
                <ul>
                    {filteredWords.map((item, idx) => {
                        const color = getWordColor(idx);
                        return (
                            <li key={item.text}>
                                <a
                                    id={`word-tag-${idx}`}
                                    href={`#${encodeURIComponent(item.text)}`}
                                    data-weight={item.value}
                                    style={{ color }}
                                    onClick={(e) => e.preventDefault()}
                                >
                                    {item.text}
                                </a>
                            </li>
                        );
                    })}
                </ul>
            </div>

            {viewMode === 'cloud' && (
                <div
                    key="wordcloud-view"
                    ref={containerRef}
                    className="relative w-full flex-1 min-h-105 md:min-h-118 rounded-xl bg-linear-to-b from-zinc-900/50 via-zinc-950/80 to-zinc-950 border border-zinc-800/60 overflow-hidden flex flex-col select-none"
                >
                    {filteredWords.length === 0 ? (
                        <div className="py-16 text-center text-zinc-500 text-xs m-auto">
                            Tidak ada kata yang sesuai dengan pencarian "{searchQuery}"
                        </div>
                    ) : (
                        <div className="flex flex-col flex-1 w-full h-full min-h-0">
                            {/* Area Canvas 3D */}
                            <div className="relative w-full flex-1 min-h-0">
                                <canvas
                                    id="wordcloud-canvas"
                                    ref={canvasRef}
                                    className="absolute inset-0 w-full h-full block"
                                >
                                    <p>Peramban Anda tidak mendukung HTML5 Canvas.</p>
                                </canvas>
                            </div>

                            <div className="w-full shrink-0 flex items-center justify-between flex-wrap gap-2 px-3 py-2 bg-zinc-900/70 border-t border-zinc-800/60 text-xs backdrop-blur-sm z-10">
                                <div className="flex items-center gap-2 text-zinc-400 text-[11px]">
                                    <span className="text-zinc-500 hidden sm:inline">
                                        • Geser kursor mouse atau sentuh layar untuk memutar 360°
                                    </span>
                                </div>

                                <div className="flex items-center gap-1.5">
                                    <div className="flex rounded-lg bg-zinc-950 p-0.5 border border-zinc-800">
                                        <button
                                            onClick={() => setCloudShape('sphere')}
                                            title="Bentuk Bola 3D"
                                            className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition cursor-pointer ${cloudShape === 'sphere' ? 'bg-zinc-800 text-sky-400' : 'text-zinc-400 hover:text-zinc-200'
                                                }`}
                                        >
                                            Bola 3D
                                        </button>
                                        <button
                                            onClick={() => setCloudShape('hcylinder')}
                                            title="Bentuk Silinder Vertikal"
                                            className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition cursor-pointer ${cloudShape === 'hcylinder' ? 'bg-zinc-800 text-sky-400' : 'text-zinc-400 hover:text-zinc-200'
                                                }`}
                                        >
                                            Silinder
                                        </button>
                                        <button
                                            onClick={() => setCloudShape('hring')}
                                            title="Bentuk Cincin Melingkar"
                                            className={`px-2 py-0.5 rounded-md text-[11px] font-medium transition cursor-pointer ${cloudShape === 'hring' ? 'bg-zinc-800 text-sky-400' : 'text-zinc-400 hover:text-zinc-200'
                                                }`}
                                        >
                                            Cincin
                                        </button>
                                    </div>

                                    <button
                                        onClick={toggleAutoRotate}
                                        title={isAutoRotating ? 'Jeda Rotasi Otomatis' : 'Mulai Rotasi Otomatis'}
                                        className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 hover:text-white text-[11px] font-medium transition cursor-pointer"
                                    >
                                        {isAutoRotating ? (
                                            <>
                                                <svg className="w-3 h-3 text-sky-400 shrink-0" fill="currentColor" viewBox="0 0 24 24">
                                                    <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
                                                </svg>
                                                <span>Jeda</span>
                                            </>
                                        ) : (
                                            <>
                                                <svg className="w-3 h-3 text-emerald-400 shrink-0" fill="currentColor" viewBox="0 0 24 24">
                                                    <path d="M8 5v14l11-7z" />
                                                </svg>
                                                <span>Putar</span>
                                            </>
                                        )}
                                    </button>

                                    <button
                                        onClick={handleResetPosition}
                                        title="Kembalikan Kecepatan & Posisi Semula"
                                        className="p-1 rounded-lg bg-zinc-950 hover:bg-zinc-800 border border-zinc-800 text-zinc-400 hover:text-zinc-200 transition cursor-pointer flex items-center justify-center"
                                    >
                                        <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                        </svg>
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}
                </div>
            )}

            {viewMode === 'list' && (
                <div
                    key="list-view"
                    className="relative w-full flex-1 min-h-105 md:min-h-118 rounded-xl border border-zinc-800/60 bg-zinc-950/30 overflow-hidden"
                >
                    <div
                        ref={tableContainerRef}
                        onScroll={handleTableScroll}
                        className="absolute inset-0 overflow-auto no-scrollbar"
                    >
                        <table className="w-full min-w-120 table-fixed text-left text-xs">
                            <colgroup>
                                <col className="w-20" />
                                <col className="w-30" />
                                <col className="w-45" />
                                <col className="w-30" />
                            </colgroup>
                            <thead className="sticky top-0 z-10 bg-zinc-900 text-zinc-400 border-b border-zinc-800">
                                <tr>
                                    <th className="py-2.5 px-3 text-center font-medium">Peringkat</th>
                                    <th className="py-2.5 px-3 font-medium">Kata Kunci</th>
                                    <th className="py-2.5 px-3 font-medium">Frekuensi Relatif</th>
                                    <th className="py-2.5 px-3 text-right font-medium">Total Sebutan</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-zinc-800/40 text-zinc-300">
                                {filteredWords.length === 0 ? (
                                    <tr>
                                        <td colSpan={4} className="py-8 text-center text-zinc-500 text-xs">
                                            Tidak ada kata yang sesuai dengan pencarian "{searchQuery}"
                                        </td>
                                    </tr>
                                ) : (
                                    filteredWords.map((item, idx) => {
                                        const rank = idx + 1;
                                        const relativePct = maxVal > 0 ? (item.value / maxVal) * 100 : 0;

                                        let rankBadge = <span className="font-semibold text-xs">#{rank}</span>;
                                        if (rank === 1) rankBadge = <span className="inline-flex"><svg className='w-4 h-4' xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="52" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="220" cy="80" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="36" cy="80" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="120.02 70.35 88 144 48.61 95.52" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="207.39 95.52 168 144 135.98 70.35" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M39.29,99.73l15.6,93.59A8,8,0,0,0,62.78,200H193.22a8,8,0,0,0,7.89-6.68l15.6-93.59" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span>;
                                        else if (rank === 2) rankBadge = <span className="inline-flex"><svg className='w-4 h-4' xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="192" r="40" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M128,152l82.72-37.6a9,9,0,0,0,5.28-8.2V57a9,9,0,0,0-9-9H49a9,9,0,0,0-9,9v49.2a9,9,0,0,0,5.28,8.2Z" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><line x1="168" y1="48" x2="168" y2="133.82" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><line x1="88" y1="48" x2="88" y2="133.82" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span>;
                                        else if (rank === 3) rankBadge = <span className="inline-flex"><svg className='w-4 h-4' xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="96" r="80" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="128" cy="96" r="48" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="176 160 176 240 127.99 216 80 240 80 160.01" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span>;

                                        return (
                                            <tr
                                                key={item.text}
                                                className="hover:bg-zinc-800/40 transition"
                                            >
                                                <td style={{ color: getWordColor(idx) }} className="py-2 px-3 text-center">{rankBadge}</td>
                                                <td className="py-2 px-3 truncate">
                                                    <span style={{ color: getUserNameColor(idx) }} className='text-xs sm:text-sm font-medium'>
                                                        {item.text}
                                                    </span>
                                                </td>
                                                <td className="py-2 px-3">
                                                    <div className="w-full bg-zinc-800 h-2 rounded-full overflow-hidden">
                                                        <div
                                                            style={{ width: `${relativePct}%`, backgroundColor: getWordColor(idx) }}
                                                            className='h-full rounded-full'
                                                        />
                                                    </div>
                                                </td>
                                                <td style={{ color: getUserNameColor(idx) }} className="py-2 px-3 text-right">
                                                    <span className="font-bold text-xs sm:text-sm">
                                                        {Number(item.value).toLocaleString('id-ID')}
                                                    </span>
                                                    <span className="text-[11px] font-normal ml-1">
                                                        pesan
                                                    </span>
                                                </td>
                                            </tr>
                                        );
                                    })
                                )}
                            </tbody>
                        </table>
                    </div>

                    <div
                        ref={vThumbRef}
                        className="absolute right-0 top-0 w-1 bg-zinc-700 rounded-full pointer-events-none opacity-0 transition-opacity duration-500 ease-out z-20"
                        style={{ height: '0px' }}
                    />

                    <div
                        ref={hThumbRef}
                        className="absolute bottom-0 left-0 h-1 bg-zinc-700 rounded-full pointer-events-none opacity-0 transition-opacity duration-500 ease-out z-20"
                        style={{ width: '0px' }}
                    />
                </div>
            )}

            {viewMode === 'chatters' && (
                <div
                    key="chatters-view"
                    className="flex flex-col gap-3 flex-1 min-h-133"
                >
                    <div
                        className="bg-zinc-950/40 border border-zinc-800/40 rounded-xl p-4 sm:p-5"
                    >
                        <h4 className="text-xs uppercase tracking-wider text-zinc-400 font-semibold text-center mb-4 flex items-center justify-center gap-1.5">
                            <span className='h-3.5 w-3.5'><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="52" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="220" cy="80" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="36" cy="80" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="120.02 70.35 88 144 48.61 95.52" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="207.39 95.52 168 144 135.98 70.35" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M39.29,99.73l15.6,93.59A8,8,0,0,0,62.78,200H193.22a8,8,0,0,0,7.89-6.68l15.6-93.59" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span>
                            <span>Top 3 Pengirim Chat</span>
                        </h4>

                        <div className="grid grid-cols-3 gap-2 sm:gap-4 items-end max-w-lg mx-auto pt-2">
                            {/* Rank 2 (Silver) */}
                            {top2Chatter ? (
                                <div className="flex flex-col items-center text-center p-3 rounded-xl bg-linear-to-b from-blue-500/15 border border-blue-500/40 shadow-blue-500/10 shadow-xl relative group cursor-default hover:shadow-blue-500/15 duration-300">
                                    <div className="absolute -top-3 px-2 py-0.5 rounded-full bg-blue-500 text-black text-[11px] font-bold flex items-center gap-1">
                                        <span className='h-3.5 w-3.5'><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="192" r="40" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M128,152l82.72-37.6a9,9,0,0,0,5.28-8.2V57a9,9,0,0,0-9-9H49a9,9,0,0,0-9,9v49.2a9,9,0,0,0,5.28,8.2Z" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><line x1="168" y1="48" x2="168" y2="133.82" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><line x1="88" y1="48" x2="88" y2="133.82" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span> #2
                                    </div>
                                    <div className="mt-1">
                                        <button type='button' onClick={() => {
                                            if (top2Chatter?.userAvatar) {
                                                onPreviewImage({
                                                    url: top2Chatter.userAvatar,
                                                    name: top2Chatter.userName
                                                })
                                            }
                                        }}
                                            className={`rounded-full ${top2Chatter?.userAvatar ? 'cursor-pointer hover:scale-105 transition-transform' : 'cursor-default'}`}
                                            title={top2Chatter?.userAvatar ? 'Lihat foto profil' : undefined}>
                                            <UserAvatar user={top2Chatter} sizeClass="w-12 h-12 sm:w-14 sm:h-14 text-sm" borderClass="shadow-blue-500/30 shadow-lg ring-2 ring-blue-500/30" />
                                        </button>
                                    </div>
                                    <span className="font-semibold text-xs sm:text-sm text-blue-200 mt-2 truncate max-w-full" title={top2Chatter.userName}>
                                        {top2Chatter.userName}
                                    </span>
                                    <span className="text-xs sm:text-sm text-blue-500 font-bold mt-0.5">
                                        {Number(top2Chatter.count).toLocaleString('id-ID')} <span className="text-[11px] font-normal text-blue-500">pesan</span>
                                    </span>
                                </div>
                            ) : <div />}

                            {/* Rank 1 (Gold - Taller) */}
                            {top1Chatter ? (
                                <div className="flex flex-col items-center text-center p-3.5 sm:p-4 rounded-xl bg-linear-to-b from-amber-500/15 border border-amber-500/40 shadow-amber-500/10 shadow-xl relative -translate-y-2 group cursor-default hover:shadow-amber-500/15 duration-300">
                                    <div className="absolute -top-3.5 px-2.5 py-0.5 rounded-full bg-amber-500 text-black text-[11px] font-extrabold flex items-center gap-1">
                                        <span className='h-3.5 w-3.5'><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="52" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="220" cy="80" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="36" cy="80" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="120.02 70.35 88 144 48.61 95.52" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="207.39 95.52 168 144 135.98 70.35" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M39.29,99.73l15.6,93.59A8,8,0,0,0,62.78,200H193.22a8,8,0,0,0,7.89-6.68l15.6-93.59" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span> #1
                                    </div>
                                    <div className="mt-1 relative">
                                        <button type='button' onClick={() => {
                                            if (top1Chatter?.userAvatar) {
                                                onPreviewImage({
                                                    url: top1Chatter.userAvatar,
                                                    name: top1Chatter.userName
                                                })
                                            }
                                        }}
                                            className={`rounded-full ${top1Chatter?.userAvatar ? 'cursor-pointer hover:scale-105 transition-transform' : 'cursor-default'}`}
                                            title={top1Chatter?.userAvatar ? 'Lihat foto profil' : undefined}>
                                            <UserAvatar user={top1Chatter} sizeClass="w-14 h-14 sm:w-16 sm:h-16 text-base" borderClass="shadow-amber-500/30 shadow-lg ring-2 ring-amber-500/30" />
                                        </button>
                                    </div>
                                    <span className="font-bold text-xs sm:text-sm text-amber-200 mt-2 truncate max-w-full" title={top1Chatter.userName}>
                                        {top1Chatter.userName}
                                    </span>
                                    <span className="text-xs sm:text-sm text-amber-500 font-extrabold mt-0.5">
                                        {Number(top1Chatter.count).toLocaleString('id-ID')} <span className="text-[11px] font-normal text-amber-500">pesan</span>
                                    </span>
                                </div>
                            ) : <div />}

                            {/* Rank 3 (Bronze) */}
                            {top3Chatter ? (
                                <div className="flex flex-col items-center text-center p-3 rounded-xl bg-linear-to-b from-purple-500/15 border border-purple-500/40 shadow-purple-500/10 shadow-xl relative group cursor-default hover:shadow-purple-500/15 duration-300">
                                    <div className="absolute -top-3 px-2 py-0.5 rounded-full bg-purple-500 text-black text-[11px] font-bold flex items-center gap-1">
                                        <span className='h-3.5 w-3.5'><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="96" r="80" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="128" cy="96" r="48" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="176 160 176 240 127.99 216 80 240 80 160.01" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span> #3
                                    </div>
                                    <div className="mt-1">
                                        <button type='button' onClick={() => {
                                            if (top3Chatter?.userAvatar) {
                                                onPreviewImage({
                                                    url: top3Chatter.userAvatar,
                                                    name: top3Chatter.userName
                                                })
                                            }
                                        }}
                                            className={`rounded-full ${top3Chatter?.userAvatar ? 'cursor-pointer hover:scale-105 transition-transform' : 'cursor-default'}`}
                                            title={top3Chatter?.userAvatar ? 'Lihat foto profil' : undefined}>
                                            <UserAvatar user={top3Chatter} sizeClass="w-12 h-12 sm:w-14 sm:h-14 text-sm" borderClass="shadow-purple-500/30 shadow-lg ring-2 ring-purple-500/30" />
                                        </button>
                                    </div>
                                    <span className="font-semibold text-xs sm:text-sm text-purple-200 mt-2 truncate max-w-full" title={top3Chatter.userName}>
                                        {top3Chatter.userName}
                                    </span>
                                    <span className="text-xs sm:text-sm text-purple-500 font-bold mt-0.5">
                                        {Number(top3Chatter.count).toLocaleString('id-ID')} <span className="text-[11px] font-normal text-purple-500">pesan</span>
                                    </span>
                                </div>
                            ) : <div />}
                        </div>
                    </div>
                    <div className="relative flex-1 rounded-xl border border-zinc-800/60 bg-zinc-950/30 overflow-hidden">
                        <div
                            ref={tableContainerRef}
                            onScroll={handleTableScroll}
                            className="absolute inset-0 overflow-auto no-scrollbar"
                        >
                            <table className="w-full min-w-120 table-fixed text-left text-xs">
                                <colgroup>
                                    <col className="w-20" />
                                    <col className="w-45" />
                                    <col className="w-45" />
                                    <col className="w-30" />
                                </colgroup>
                                <thead className="sticky top-0 z-10 bg-zinc-900 text-zinc-400 border-b border-zinc-800">
                                    <tr>
                                        <th className="py-2.5 px-2 text-center font-medium">Peringkat</th>
                                        <th className="py-2.5 px-2 font-medium">Pengguna IDN</th>
                                        <th className="py-2.5 px-2 font-medium">Aktivitas Relatif</th>
                                        <th className="py-2.5 px-2 text-right font-medium">Total Pesan</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-zinc-800/40 text-zinc-300">
                                    {filteredChatters.length === 0 ? (
                                        <tr>
                                            <td colSpan={4} className="py-8 text-center text-zinc-500 text-xs">
                                                {searchQuery
                                                    ? `Tidak ditemukan penonton dengan nama "${searchQuery}"`
                                                    : "Belum ada data obrolan penonton untuk siaran ini."}
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredChatters.map((chatter, idx) => {
                                            const originalIndex = topChatters.indexOf(chatter);
                                            const originalRank = originalIndex !== -1 ? originalIndex + 1 : (idx + 1);
                                            const relativePct = maxChatCount > 0 ? (Number(chatter.count) / maxChatCount) * 100 : 0;

                                            let rankBadge = <span className='font-semibold text-xs'>#{originalRank}</span>;
                                            if (originalRank === 1) rankBadge = <span className="inline-flex"><svg className='w-4 h-4' xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="52" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="220" cy="80" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="36" cy="80" r="20" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="120.02 70.35 88 144 48.61 95.52" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="207.39 95.52 168 144 135.98 70.35" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M39.29,99.73l15.6,93.59A8,8,0,0,0,62.78,200H193.22a8,8,0,0,0,7.89-6.68l15.6-93.59" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span>;
                                            else if (originalRank === 2) rankBadge = <span className="inline-flex"><svg className='w-4 h-4' xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="192" r="40" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M128,152l82.72-37.6a9,9,0,0,0,5.28-8.2V57a9,9,0,0,0-9-9H49a9,9,0,0,0-9,9v49.2a9,9,0,0,0,5.28,8.2Z" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><line x1="168" y1="48" x2="168" y2="133.82" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><line x1="88" y1="48" x2="88" y2="133.82" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span>;
                                            else if (originalRank === 3) rankBadge = <span className="inline-flex"><svg className='w-4 h-4' xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="96" r="80" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><circle cx="128" cy="96" r="48" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="176 160 176 240 127.99 216 80 240 80 160.01" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg></span>;

                                            return (
                                                <tr
                                                    key={chatter.userUuid}
                                                    className="hover:bg-zinc-800/40 transition group"
                                                >
                                                    {/* Rank */}
                                                    <td style={{ color: getWordColor(originalIndex) }} className="py-2 px-2 text-center">{rankBadge}</td>

                                                    {/* User Info */}
                                                    <td className="py-2 px-1.75">
                                                        <div className="flex items-center gap-2 min-w-0">
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    if (chatter?.userAvatar) {
                                                                        onPreviewImage({
                                                                            url: chatter.userAvatar,
                                                                            name: chatter.giftName
                                                                        });
                                                                    }
                                                                }}
                                                                className={`shrink-0 ${chatter?.userAvatar ? 'cursor-pointer hover:scale-110 transition-transform' : 'cursor-default'}`}
                                                                title={chatter?.userAvatar ? 'Lihat icon chatter' : undefined}
                                                            >
                                                                <UserAvatar user={chatter} sizeClass="w-7 h-7 text-[11px]" />
                                                            </button>
                                                            <div className="min-w-0">
                                                                <p style={{ color: getUserNameColor(originalIndex) }} className="text-xs sm:text-sm font-semibold truncate max-w-40 sm:max-w-xs" title={chatter.userName}>
                                                                    {chatter.userName}
                                                                </p>
                                                            </div>
                                                        </div>
                                                    </td>

                                                    {/* Relative Progress Bar */}
                                                    <td className="py-2 px-2">
                                                        <div className="w-full bg-zinc-800/80 h-2 rounded-full overflow-hidden">
                                                            <div
                                                                style={{ width: `${relativePct}%`, backgroundColor: getWordColor(originalIndex) }}
                                                                className='h-full rounded-full transition-all duration-500'
                                                            />
                                                        </div>
                                                    </td>

                                                    {/* Count */}
                                                    <td style={{ color: getUserNameColor(idx) }} className="py-2 px-2 text-right">
                                                        <span className="font-bold text-xs sm:text-sm">
                                                            {Number(chatter.count).toLocaleString('id-ID')}
                                                        </span>
                                                        <span className="text-[11px] font-normal ml-1">
                                                            pesan
                                                        </span>
                                                    </td>
                                                </tr>
                                            );
                                        })
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div
                            ref={vThumbRef}
                            className="absolute right-0 top-0 w-1 bg-zinc-700 rounded-full pointer-events-none opacity-0 transition-opacity duration-500 ease-out z-20"
                            style={{ height: '0px' }}
                        />

                        <div
                            ref={hThumbRef}
                            className="absolute bottom-0 left-0 h-1 bg-zinc-700 rounded-full pointer-events-none opacity-0 transition-opacity duration-500 ease-out z-20"
                            style={{ width: '0px' }}
                        />
                    </div>
                </div>
            )}
        </div>
    );
}
