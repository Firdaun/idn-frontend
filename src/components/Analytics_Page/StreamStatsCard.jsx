import { countMemberSnapshots, formatLiveTime, calculateDurationAtTime } from '../../../utils/analyticsHelpers';

export default function StreamStatsCard({
    isLoading = false,
    isCurrentSessionLive = false,
    chartData = [],
    selectedStreamer = null,
    setSelectedStreamer,
    activeSession = null,
    activeSentiment = null,
    isSnapshotHighlight = false
}) {
    if (isLoading) {
        return (
            <div id="analytics-stats-card" className="bg-zinc-900/40 border border-zinc-800/50 rounded-xl p-4 lg:p-5 space-y-3 lg:space-y-5 flex-1 animate-pulse">
                {/* Header Skeleton */}
                <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2.5 lg:pb-5">
                    <div className="h-5 sm:h-6 w-36 bg-zinc-800 rounded" />
                    <div className="h-4 w-20 bg-zinc-800/80 rounded" />
                </div>

                {/* 8 Grid Metrik Skeleton */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2.5 lg:gap-3">
                    {[...Array(8)].map((_, i) => (
                        <div key={i} className="bg-zinc-950/40 border border-zinc-800/60 rounded-lg p-2.5 space-y-2">
                            <div className="h-3.5 w-24 bg-zinc-800/80 rounded" />
                            <div className="h-5 sm:h-6 w-16 bg-zinc-800/90 rounded" />
                        </div>
                    ))}
                </div>

                {/* Snapshot Inspector Skeleton */}
                <div className="bg-zinc-950/30 border border-zinc-800/60 rounded-lg p-3 flex flex-col justify-center items-center h-[90.3px] space-y-2">
                    <div className="h-3.5 w-36 bg-zinc-800/80 rounded" />
                    <div className="h-3 w-52 sm:w-64 bg-zinc-800/50 rounded" />
                </div>
            </div>
        );
    }

    const handleCloseSnapshot = () => {
        if (typeof setSelectedStreamer === 'function') {
            setSelectedStreamer(prev => prev ? ({
                ...prev,
                clickedTime: null,
                clickedViewers: null,
                clickedChat: null,
                clickedPos: null,
                clickedNeu: null,
                clickedNeg: null
            }) : null);
        }
    };

    const metrics = [
        { label: 'Puncak Penonton', value: activeSession?.peakViewers?.toLocaleString('id-ID') },
        { label: 'Rata-rata Penonton', value: Math.round(activeSession?.avgViewers || 0).toLocaleString('id-ID') },
        { label: 'Total Pesan', value: activeSentiment?.totalChat?.toLocaleString('id-ID') },
        { label: 'Puncak Pesan / 30 dtk', value: activeSession?.peakChat },
        { label: 'Rata-rata Pesan / 30 dtk', value: activeSession?.avgChat },
        { label: 'Sentimen Positif', value: activeSentiment?.positivePercentage }
    ];

    return (
        <div id="analytics-stats-card" className="bg-zinc-900/40 border border-zinc-800/50 rounded-xl p-4 lg:p-5 space-y-3 lg:space-y-5 flex-1">
            <div className="flex items-center justify-between border-b border-zinc-800/80 pb-2.5 lg:pb-5">
                <span className="text-sm sm:text-base font-semibold text-zinc-100 flex items-center gap-2">
                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-chart-line preview-icon"><path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="m19 9-5 5-4-4-3 3"/></svg>
                    Statistik Siaran
                </span>
                <span className="text-xs text-zinc-400">
                    {`${countMemberSnapshots(chartData, selectedStreamer?.name, activeSession?.slug)}x cuplikan`}
                </span>
            </div>

            {/* Ringkasan Metrik / Pemberitahuan Siaran Sedang Berlangsung */}
            {isCurrentSessionLive ? (
                <div className="bg-zinc-950/40 border border-zinc-800/60 rounded-lg p-5 text-center space-y-2">
                    <p className="text-zinc-200 font-medium text-sm">🔴 Siaran Sedang Berlangsung</p>
                    <p className="text-xs text-zinc-400 max-w-md mx-auto">
                        Ringkasan statistik siaran (puncak & rata-rata penonton serta pesan) sedang dikumpulkan dan akan otomatis tersedia setelah sesi siaran ini selesai.
                    </p>
                </div>
            ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-2.5 lg:gap-3">
                    {metrics.map((metric) => (
                        <div key={metric.label} className="bg-zinc-950/40 border border-zinc-800/60 rounded-lg p-2.5">
                            <span className="text-xs text-zinc-400 font-medium block truncate">{metric.label}</span>
                            <div className="font-bold text-zinc-100 text-base sm:text-lg mt-0.5">
                                {metric.value}
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {/* Snapshot Inspector (Titik Cuplikan Terpilih) */}
            {selectedStreamer?.clickedTime ? (
                <div
                    className={`border rounded-lg p-3 space-y-2 transition-all duration-500 ease-out ${isSnapshotHighlight
                        ? 'bg-indigo-950/40 border-indigo-400/80 shadow-[0_0_24px_rgba(99,102,241,0.25)] animate-snapshot-pop'
                        : 'bg-indigo-950/20 border-indigo-500/30 shadow-none'
                        }`}
                >
                    <div className="flex items-center justify-between text-xs border-b border-indigo-500/20 pb-1.5">
                        <span className={`font-semibold flex items-center gap-1.5 transition-colors duration-300 ${isSnapshotHighlight ? 'text-indigo-200' : 'text-indigo-300'
                            }`}>
                            <span>📍</span>
                            <span>Titik Cuplikan Terpilih</span>
                        </span>
                        <div className="flex items-center">
                            <span className={`text-[11px] font-mono px-1.5 py-0.5 rounded font-semibold transition-all duration-300 ${isSnapshotHighlight
                                ? 'bg-indigo-500/30 text-indigo-100 animate-flash-badge'
                                : 'text-zinc-400 bg-transparent'
                                }`}>
                                {formatLiveTime(selectedStreamer.clickedTime)}
                            </span>
                            <button
                                type="button"
                                onClick={handleCloseSnapshot}
                                className="text-zinc-400 hover:text-zinc-200 transition text-[11px] px-1 rounded hover:bg-indigo-500/20 cursor-pointer"
                                title="Tutup cuplikan titik"
                            >
                                ✕
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 text-xs">
                        <div>
                            <span className="text-[11px] text-zinc-400 block">Durasi Saat Itu</span>
                            <span className={`font-semibold text-zinc-200 block ${isSnapshotHighlight ? 'animate-number-flip' : ''}`}>
                                {calculateDurationAtTime(activeSession?.liveAt, selectedStreamer.clickedTime)}
                            </span>
                        </div>
                        <div>
                            <span className="text-[11px] text-zinc-400 block">Penonton</span>
                            <span className={`font-bold flex gap-1 transition-colors duration-300 ${isSnapshotHighlight ? 'animate-number-flip text-white' : 'text-zinc-100'}`}>
                                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-users preview-icon"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/></svg> 
                                {selectedStreamer.clickedViewers}
                            </span>
                        </div>
                        <div>
                            <span className="text-[11px] text-zinc-400 block">Pesan / 30 dtk</span>
                            <span className={`font-bold flex gap-1 transition-colors duration-300 ${isSnapshotHighlight ? 'animate-number-flip text-white' : 'text-zinc-100'}`}>
                                <svg xmlns="http://www.w3.org/2000/svg" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-message-circle-more preview-icon"><path d="M2.992 16.342a2 2 0 0 1 .094 1.167l-1.065 3.29a1 1 0 0 0 1.236 1.168l3.413-.998a2 2 0 0 1 1.099.092 10 10 0 1 0-4.777-4.719"/><path d="M8 12h.01"/><path d="M12 12h.01"/><path d="M16 12h.01"/></svg>
                                {selectedStreamer.clickedChat}
                            </span>
                        </div>
                        <div>
                            <span className="text-[11px] text-zinc-400 block">Sentimen</span>
                            <span className={`font-semibold text-[11px] text-zinc-200 flex items-center gap-1 ${isSnapshotHighlight ? 'animate-number-flip' : ''}`}>
                                <span className="text-emerald-400">🟢 {selectedStreamer.clickedPos}</span>
                                <span className="text-sky-400">🔵 {selectedStreamer.clickedNeu}</span>
                                <span className="text-rose-400">🔴 {selectedStreamer.clickedNeg}</span>
                            </span>
                        </div>
                    </div>
                </div>
            ) : (
                <div className="bg-zinc-950/30 border border-dashed border-zinc-800/80 rounded-lg p-3 flex flex-col justify-center text-center h-[90.3px] space-y-1">
                    <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-zinc-400">
                        <span>📍</span>
                        <span>Titik Cuplikan Terpilih</span>
                    </div>
                    <p className="text-[11px] text-zinc-500 leading-relaxed max-w-lg mx-auto">
                        Nilai pada bagian ini akan terisi jika kamu mengklik salah satu titik pada garis grafik di bawah.
                    </p>
                </div>
            )}
        </div>
    );
}
