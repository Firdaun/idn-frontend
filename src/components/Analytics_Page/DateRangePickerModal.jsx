import { useState, useMemo, useEffect, useRef } from 'react';

const MONTH_NAMES = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const DAY_NAMES = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function TimeRollerColumn({ value, min = 0, max = 59, onChange, label }) {
    const format = (v) => String(v).padStart(2, '0');
    const total = max + 1;
    const prevVal = (value - 1 + total) % total;
    const nextVal = (value + 1) % total;

    const containerRef = useRef(null);

    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;

        const handleWheel = (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (e.deltaY < 0) {
                onChange(nextVal);
            } else if (e.deltaY > 0) {
                onChange(prevVal);
            }
        };

        el.addEventListener('wheel', handleWheel, { passive: false });
        return () => el.removeEventListener('wheel', handleWheel);
    }, [onChange, nextVal, prevVal]);

    const handlePointerDown = (e) => {
        const startY = e.clientY;
        const startVal = value;

        const handlePointerMove = (moveEvent) => {
            const diffY = startY - moveEvent.clientY;
            if (Math.abs(diffY) > 8) {
                const step = Math.round(diffY / 18);
                const newVal = ((startVal + step) % total + total) % total;
                onChange(newVal);
            }
        };

        const handlePointerUp = () => {
            window.removeEventListener('pointermove', handlePointerMove);
            window.removeEventListener('pointerup', handlePointerUp);
        };

        window.addEventListener('pointermove', handlePointerMove);
        window.addEventListener('pointerup', handlePointerUp);
    };

    return (
        <div
            ref={containerRef}
            className="flex flex-col items-center select-none touch-none"
        >
            <span className="text-[10px] font-semibold text-zinc-500 uppercase tracking-wider mb-1">
                {label}
            </span>

            {/* Tombol Panah Atas */}
            <button
                type="button"
                onClick={() => onChange(nextVal)}
                className="p-1 text-zinc-500 hover:text-sky-400 hover:bg-zinc-800/60 rounded-md transition cursor-pointer"
                title={`Tambah ${label}`}
            >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 15l7-7 7 7" />
                </svg>
            </button>

            {/* Preview Angka Sebelumnya (Bisa Diklik) */}
            <button
                type="button"
                onClick={() => onChange(prevVal)}
                className="text-xs font-mono text-zinc-600 hover:text-zinc-400 transition cursor-pointer py-0.5"
                title={`Pilih ${format(prevVal)}`}
            >
                {format(prevVal)}
            </button>

            {/* Angka Utama Terpilih (Highlight) - Bisa Diputar Roda Mouse / Di-drag */}
            <div
                onPointerDown={handlePointerDown}
                className="my-1 w-13 sm:w-14 h-11 sm:h-12 rounded-xl bg-zinc-900 border border-sky-500/50 text-sky-400 font-mono font-bold text-xl sm:text-2xl flex items-center justify-center shadow-lg shadow-sky-500/10 transition-transform active:scale-95 cursor-ns-resize"
                title="Putar roda mouse ke atas/bawah atau drag untuk mengganti"
            >
                {format(value)}
            </div>

            {/* Preview Angka Berikutnya (Bisa Diklik) */}
            <button
                type="button"
                onClick={() => onChange(nextVal)}
                className="text-xs font-mono text-zinc-600 hover:text-zinc-400 transition cursor-pointer py-0.5"
                title={`Pilih ${format(nextVal)}`}
            >
                {format(nextVal)}
            </button>

            {/* Tombol Panah Bawah */}
            <button
                type="button"
                onClick={() => onChange(prevVal)}
                className="p-1 text-zinc-500 hover:text-sky-400 hover:bg-zinc-800/60 rounded-md transition cursor-pointer"
                title={`Kurang ${label}`}
            >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                </svg>
            </button>
        </div>
    );
}

export default function DateRangePickerModal({
    isOpen,
    onClose,
    initialStartDate,
    initialEndDate = null,
    initialIsRange = false,
    initialHasCustomTime = false,
    initialStartTime = null,
    initialEndTime = null,
    onApply
}) {
    const today = useMemo(() => { const d = new Date(); d.setHours(0, 0, 0, 0); return d }, []);

    // Mode: 'date' (Kalender) atau 'time' (Pengaturan Jam)
    const [mode, setMode] = useState(() => initialHasCustomTime ? 'time' : 'date');

    // Internal navigation month
    const [navDate, setNavDate] = useState(() => {
        return new Date(initialStartDate.getFullYear(), initialStartDate.getMonth(), 1);
    });

    // Draft selection states for date
    const [tempStart, setTempStart] = useState(initialStartDate);
    const [tempEnd, setTempEnd] = useState(() => (initialIsRange && initialEndDate) ? initialEndDate : null);

    // Draft selection states for time (Default: 17:00 - 23:59 atau waktu tersimpan)
    const parseTime = (timeStr, defaultHour, defaultMinute) => {
        if (!timeStr) return { hour: defaultHour, minute: defaultMinute };
        const parts = timeStr.split(':').map(Number);
        return {
            hour: isNaN(parts[0]) ? defaultHour : parts[0],
            minute: isNaN(parts[1]) ? defaultMinute : parts[1]
        };
    };

    const initialStart = parseTime(initialStartTime, 17, 37);
    const initialEnd = parseTime(initialEndTime, 18, 55);

    const [startHour, setStartHour] = useState(initialStart.hour);
    const [startMinute, setStartMinute] = useState(initialStart.minute);
    const [endHour, setEndHour] = useState(initialEnd.hour);
    const [endMinute, setEndMinute] = useState(initialEnd.minute);

    // Tanggal yang dipilih khusus di tab Jam (default mengikuti rentang kalender)
    const [timeStartDate, setTimeStartDate] = useState(initialStartDate);
    const [timeEndDate, setTimeEndDate] = useState(() => (initialIsRange && initialEndDate) ? new Date(initialEndDate) : initialStartDate);

    // Sync draft states when modal opens
    useEffect(() => {
        if (isOpen) {
            const startD = new Date(initialStartDate);
            const endD = (initialIsRange && initialEndDate) ? new Date(initialEndDate) : null;
            setTempStart(startD);
            setTempEnd(endD);
            setTimeStartDate(startD);
            setTimeEndDate(endD || startD);
            setNavDate(new Date(initialStartDate.getFullYear(), initialStartDate.getMonth(), 1));
            setMode(initialHasCustomTime ? 'time' : 'date');

            const s = parseTime(initialStartTime, 17, 37);
            const e = parseTime(initialEndTime, 18, 55);
            setStartHour(s.hour);
            setStartMinute(s.minute);
            setEndHour(e.hour);
            setEndMinute(e.minute);
        }
    }, [isOpen, initialStartDate, initialEndDate, initialIsRange, initialHasCustomTime, initialStartTime, initialEndTime]);

    // Close on Escape
    useEffect(() => {
        const handleKeyDown = (e) => {
            if (e.key === 'Escape' && isOpen) {
                onClose();
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, onClose]);

    const modalRef = useRef(null);

    if (!isOpen) return null;

    // Month Navigation
    const handlePrevMonth = () => {
        setNavDate(prev => new Date(prev.getFullYear(), prev.getMonth() - 1, 1));
    };

    const handleNextMonth = () => {
        setNavDate(prev => new Date(prev.getFullYear(), prev.getMonth() + 1, 1));
    };

    const daysInMonth = new Date(navDate.getFullYear(), navDate.getMonth() + 1, 0).getDate();
    const firstDayIdx = (new Date(navDate.getFullYear(), navDate.getMonth(), 1).getDay() + 6) % 7;
    const daysInPrevMonth = new Date(navDate.getFullYear(), navDate.getMonth(), 0).getDate();

    const calendarCells = [];

    // Prev month padding
    for (let i = firstDayIdx - 1; i >= 0; i--) {
        const d = new Date(navDate.getFullYear(), navDate.getMonth() - 1, daysInPrevMonth - i);
        calendarCells.push({
            date: d,
            isCurrentMonth: false,
            key: d.getTime()
        });
    }

    // Current month days
    for (let i = 1; i <= daysInMonth; i++) {
        const d = new Date(navDate.getFullYear(), navDate.getMonth(), i);
        calendarCells.push({
            date: d,
            isCurrentMonth: true,
            key: d.getTime()
        });
    }

    // Next month padding to fill grid
    const remaining = (7 - (calendarCells.length % 7)) % 7;
    for (let i = 1; i <= remaining; i++) {
        const d = new Date(navDate.getFullYear(), navDate.getMonth() + 1, i);
        calendarCells.push({
            date: d,
            isCurrentMonth: false,
            key: d.getTime()
        });
    }

    // Handle date click
    const handleDateClick = (clickedDate) => {
        const clickedKey = new Date(clickedDate);
        if (clickedKey.getTime() > today.getTime()) return;

        // If currently both start and end exist: start new selection
        if (tempStart && tempEnd) {
            setTempStart(clickedKey);
            setTempEnd(null);
            return;
        }

        // If only start exists
        if (tempStart && !tempEnd) {
            if (clickedKey.getTime() === tempStart.getTime()) {
                // Clicked same date: keep as single day selection
                setTempEnd(null);
            } else if (clickedKey < tempStart) {
                // Clicked earlier date: set clicked as start, previous start as end
                setTempEnd(tempStart);
                setTempStart(clickedKey);
            } else {
                // Clicked later date: set as end date
                setTempEnd(clickedKey);
            }
        }
    };

    // Range preview check
    const isDateInRange = (cellKey) => {
        if (!tempStart || !tempEnd) return false;

        return cellKey >= tempStart.getTime() && cellKey <= tempEnd.getTime()
    };

    // Daftar tanggal dari rentang yang dipilih di kalender untuk dropdown tab Jam
    const rangeDateOptions = (() => {
        if (!tempStart) return [];
        const options = [];
        const start = new Date(tempStart);
        const end = new Date(tempEnd || tempStart);
        end.setHours(0, 0, 0, 0);
        const cursor = new Date(start);
        while (cursor <= end) {
            options.push(new Date(cursor));
            cursor.setDate(cursor.getDate() + 1);
        }
        return options;
    })();

    const now = new Date();
    const startDateTime = new Date(timeStartDate);
    startDateTime.setHours(startHour, startMinute, 0, 0);

    const endDateTime = new Date(timeEndDate);
    endDateTime.setHours(endHour, endMinute, 59, 999);

    const isInvalidOrder = startDateTime >= endDateTime;
    const isFutureTime = startDateTime > now || endDateTime > now;
    const isInvalidTime = isInvalidOrder || isFutureTime;

    // Apply action
    const handleApply = () => {
        if (!tempStart) return;

        if (mode === 'time') {
            if (isInvalidTime) return;
            const appliedStart = new Date(timeStartDate);
            const appliedEnd = new Date(timeEndDate);
            appliedEnd.setHours(0, 0, 0, 0);
            const isSameDay = appliedStart.getTime() === appliedEnd.getTime();

            onApply({
                startDate: appliedStart,
                endDate: isSameDay ? null : appliedEnd,
                isRange: !isSameDay,
                hasCustomTime: true,
                startTime: `${String(startHour).padStart(2, '0')}:${String(startMinute).padStart(2, '0')}`,
                endTime: `${String(endHour).padStart(2, '0')}:${String(endMinute).padStart(2, '0')}`
            });
        } else {
            onApply({
                startDate: tempStart,
                endDate: tempEnd,
                isRange: Boolean(tempEnd),
                hasCustomTime: false,
                startTime: null,
                endTime: null
            });
        }
        onClose();
    };

    // Label for current selection summary
    const selectionSummary = (() => {
        if (!tempStart) return 'Pilih tanggal pada kalender';

        const fmt = (d) => d.toLocaleDateString('id-ID', {
            day: 'numeric',
            month: 'short'
        });

        if (mode === 'time') {
            const startTimeStr = `${String(startHour).padStart(2, '0')}:${String(startMinute).padStart(2, '0')}`;
            const endTimeStr = `${String(endHour).padStart(2, '0')}:${String(endMinute).padStart(2, '0')}`;
            const isSameTimeDay = timeStartDate.toDateString() === timeEndDate.toDateString();
            const labelStr = isSameTimeDay
                ? `${fmt(timeStartDate)} (${startTimeStr} - ${endTimeStr})`
                : `${fmt(timeStartDate)} ${startTimeStr} — ${fmt(timeEndDate)} ${endTimeStr}`;
            const diffMin = Math.round((endDateTime - startDateTime) / 60000);

            let durStr = '';
            if (diffMin >= 0) {
                const h = Math.floor(diffMin / 60);
                const m = diffMin % 60;
                durStr = h > 0 ? `${h} jam ${m > 0 ? `${m} mnt` : ''}` : `${m} menit`;
            }

            return (
                <div className="flex w-62 flex-row justify-between">
                    <div>
                        <span className="text-[11px] text-zinc-500 block">Status Pilihan:</span>
                        <span className="text-sky-400 font-semibold">{labelStr}</span>
                    </div>
                    {!isInvalidTime && (
                        <div className='flex'>
                            <span className="text-[11px] mt-auto px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-300 font-sm">
                                Durasi {durStr}
                            </span>
                        </div>
                    )}
                </div>
            );
        }

        if (tempEnd) {
            const diffDays = Math.round((tempEnd - tempStart) / (1000 * 60 * 60 * 24)) + 1;
            return (
                <div className="flex w-48 flex-row justify-between">
                    <span className="text-sky-400 font-semibold">{fmt(tempStart)} — {fmt(tempEnd)}</span>
                    <span className="text-[11px] px-2 py-0.5 rounded-full bg-sky-500/15 border border-sky-500/30 text-sky-300 font-medium w-fit">
                        Rentang {diffDays} Hari
                    </span>
                </div>
            );
        }

        const isTodaySelected = tempStart.getTime() === today.getTime()

        return (
            <div className="flex items-center gap-2">
                <span className="text-sky-400 font-semibold">{fmt(tempStart)}</span>
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-zinc-800 border border-zinc-700 text-zinc-300 font-medium">
                    {isTodaySelected ? 'Hari Ini (1 Hari)' : 'Pilihan 1 Hari'}
                </span>
            </div>
        );
    })();

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
            {/* Click outside backdrop */}
            <div className="absolute inset-0" onClick={onClose} />

            {/* Modal Dialog */}
            <div
                ref={modalRef}
                className="relative w-full max-w-md bg-zinc-950 border border-zinc-800/90 rounded-2xl shadow-2xl overflow-hidden z-10 flex flex-col select-none"
            >
                {/* Header dengan Toggle Kalender & Jam */}
                <div className="flex items-center justify-between p-3 border-b border-zinc-800/80 bg-zinc-900/50">
                    <div className="flex items-center w-full justify-between gap-2">
                        <div className="flex items-center gap-2">
                            <button
                                type="button"
                                onClick={() => setMode('date')}
                                className={`w-8 h-8 rounded-lg flex items-center justify-center transition cursor-pointer border ${mode === 'date' ? 'text-sky-400 bg-sky-500/15 border-sky-500/30' : 'text-zinc-400 hover:text-white hover:bg-zinc-800 border-transparent'}`}
                                title="Mode Kalender (Pilih Tanggal)"
                            >
                                <svg className="w-5 h-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><rect x="40" y="40" width="176" height="176" rx="8" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><line x1="176" y1="24" x2="176" y2="56" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><line x1="80" y1="24" x2="80" y2="56" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><line x1="40" y1="88" x2="216" y2="88" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="88 128 104 120 104 184" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><path d="M138.14,128a16,16,0,1,1,26.64,17.63L136,184h32" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg>
                            </button>
                            <h3 className="text-sm font-semibold text-zinc-100">
                                {mode === 'date' ? 'Pilih Tanggal & Rentang Waktu' : 'Pengaturan Rentang Jam'}
                            </h3>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                setMode('time');
                                setTimeStartDate(tempStart)
                                setTimeEndDate(tempEnd || tempStart)
                            }}
                            className={`w-8 h-8 rounded-lg flex items-center justify-center transition cursor-pointer border ${mode === 'time' ? 'text-sky-400 bg-sky-500/15 border-sky-500/30' : 'text-zinc-400 hover:text-white hover:bg-zinc-800 border-transparent'}`}
                            title="Mode Jam (Atur Rentang Jam)"
                        >
                            <svg className="w-5 h-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256"><rect width="256" height="256" fill="none" /><circle cx="128" cy="128" r="96" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /><polyline points="128 72 128 128 184 128" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="16" /></svg>
                        </button>
                    </div>
                </div>

                {/* Body: Tampilan Kalender atau Tampilan Jam */}
                {mode === 'date' ? (
                    <div className="p-3 space-y-3">
                        {/* Month Navigator */}
                        <div className="flex items-center justify-between pb-1">
                            <button
                                onClick={handlePrevMonth}
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 border border-transparent hover:border-zinc-800 transition cursor-pointer"
                                title="Bulan Sebelumnya"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                                </svg>
                            </button>

                            <div className="text-sm font-semibold text-zinc-100 tracking-wide">
                                {MONTH_NAMES[navDate.getMonth()]} {navDate.getFullYear()}
                            </div>

                            <button
                                onClick={handleNextMonth}
                                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-zinc-900 border border-transparent hover:border-zinc-800 transition cursor-pointer"
                                title="Bulan Berikutnya"
                            >
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                </svg>
                            </button>
                        </div>

                        {/* Day Names Grid */}
                        <div className="grid grid-cols-7 gap-1 text-center">
                            {DAY_NAMES.map((name) => (
                                <div key={name} className="text-[11px] font-semibold text-zinc-500 py-1">
                                    {name}
                                </div>
                            ))}
                        </div>

                        {/* Days Cells Grid */}
                        <div className="grid grid-cols-7 gap-y-1">
                            {calendarCells.map((cell) => {
                                const isFuture = cell.key > today.getTime()
                                const isCurrentDay = cell.key === today.getTime()
                                const isStart = cell.key === tempStart.getTime()
                                const isEnd = cell.key === tempEnd?.getTime()
                                const inRange = isDateInRange(cell.key);

                                // 1. Atur Background Strip Rentang agar pas di tengah lingkaran
                                let rangeBg = null;
                                if (tempEnd) {
                                    if (isStart) {
                                        rangeBg = <div className="absolute top-1/2 -translate-y-1/2 left-1/2 right-0 h-9 bg-sky-500/20 z-0" />;
                                    } else if (isEnd) {
                                        rangeBg = <div className="absolute top-1/2 -translate-y-1/2 left-0 right-1/2 h-9 bg-sky-500/20 z-0" />;
                                    } else if (inRange) {
                                        rangeBg = <div className="absolute top-1/2 -translate-y-1/2 left-0 right-0 h-9 bg-sky-500/20 z-0" />;
                                    }
                                }

                                // 2. Style untuk Tombol Tanggal (Tetap bulat sempurna & di atas background)
                                let buttonStyle = 'relative z-10 h-9 w-9 rounded-full flex flex-col items-center justify-center text-xs transition cursor-pointer select-none text-zinc-300 hover:bg-zinc-800/80 hover:text-white';

                                if (isFuture) {
                                    buttonStyle = 'relative z-10 h-9 w-9 rounded-full text-zinc-500 opacity-40 cursor-default flex flex-col items-center justify-center text-xs';
                                } else if (!cell.isCurrentMonth) {
                                    buttonStyle = 'relative z-10 h-9 w-9 rounded-full text-zinc-500 opacity-40 hover:bg-zinc-900 flex flex-col items-center justify-center text-xs transition cursor-pointer select-none';
                                }

                                if (isStart || isEnd) {
                                    buttonStyle = 'relative z-10 h-9 w-9 rounded-full bg-sky-500 text-white font-bold shadow-md shadow-sky-500/30 flex flex-col items-center justify-center text-xs transition cursor-pointer select-none scale-102';
                                } else if (inRange) {
                                    buttonStyle = 'relative z-10 h-9 w-9 rounded-full text-sky-200 font-medium flex flex-col items-center justify-center text-xs transition cursor-pointer select-none hover:bg-sky-500/30';
                                }

                                return (
                                    <div key={cell.key} className="relative h-9 w-full flex items-center justify-center">
                                        {rangeBg}
                                        <button
                                            type="button"
                                            disabled={isFuture}
                                            onClick={() => handleDateClick(cell.date)}
                                            className={buttonStyle}
                                        >
                                            <span>{cell.date.getDate()}</span>
                                            {isCurrentDay && !isStart && !isEnd && (
                                                <span className="w-1 h-1 rounded-full bg-sky-400 absolute bottom-1" />
                                            )}
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                ) : (
                    /* Tampilan Pengaturan Jam (Bisa Diputar Roda Mouse ke Atas & Bawah) */
                    <div className="p-4 flex flex-col justify-center space-y-3.5 h-[342.5px]">
                        {/* Dua Jam yang Bisa Diputar ke Atas & Bawah (Kiri: Mulai, Kanan: Selesai) */}
                        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3 py-1">
                            {/* Jam Mulai (Kiri) */}
                            <div className="flex flex-col items-center p-3 rounded-2xl bg-zinc-900/50 border border-zinc-800/90 shadow-inner">
                                <span className="text-xs font-semibold text-emerald-400 mb-2 flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                                    Jam Mulai
                                </span>
                                {rangeDateOptions.length > 1 && (
                                    <select
                                        value={timeStartDate.getTime()}
                                        onChange={(e) => setTimeStartDate(new Date(Number(e.target.value)))}
                                        className="mb-2 px-2 py-1 text-[11px] font-medium rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-200 focus:outline-none focus:border-emerald-500/50 cursor-pointer"
                                    >
                                        {rangeDateOptions.map((d) => (
                                            <option key={d.getTime()} value={d.getTime()}>
                                                {d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                                            </option>
                                        ))}
                                    </select>
                                )}
                                <div className="flex items-center gap-1.5 sm:gap-2">
                                    <TimeRollerColumn
                                        value={startHour}
                                        min={0}
                                        max={23}
                                        onChange={setStartHour}
                                        label="Jam"
                                    />
                                    <span className="text-xl sm:text-2xl font-mono font-bold text-zinc-500 mt-2">:</span>
                                    <TimeRollerColumn
                                        value={startMinute}
                                        min={0}
                                        max={59}
                                        onChange={setStartMinute}
                                        label="Menit"
                                    />
                                </div>
                            </div>

                            {/* Separator Tengah */}
                            <div className="flex flex-col items-center justify-center px-1">
                                <span className="text-2xl sm:text-3xl font-extrabold text-zinc-600">—</span>
                                <span className="text-[10px] text-zinc-500 font-medium">s/d</span>
                            </div>

                            {/* Jam Selesai (Kanan) */}
                            <div className="flex flex-col items-center p-3 rounded-2xl bg-zinc-900/50 border border-zinc-800/90 shadow-inner">
                                <span className="text-xs font-semibold text-rose-400 mb-2 flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-rose-400"></span>
                                    Jam Selesai
                                </span>
                                {rangeDateOptions.length > 1 && (
                                    <select
                                        value={timeEndDate.getTime()}
                                        onChange={(e) => setTimeEndDate(new Date(Number(e.target.value)))}
                                        className="mb-2 px-2 py-1 text-[11px] font-medium rounded-lg bg-zinc-950 border border-zinc-800 text-zinc-200 focus:outline-none focus:border-rose-500/50 cursor-pointer"
                                    >
                                        {rangeDateOptions.map((d) => (
                                            <option key={d.getTime()} value={d.getTime()}>
                                                {d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' })}
                                            </option>
                                        ))}
                                    </select>
                                )}
                                <div className="flex items-center gap-1.5 sm:gap-2">
                                    <TimeRollerColumn
                                        value={endHour}
                                        min={0}
                                        max={23}
                                        onChange={setEndHour}
                                        label="Jam"
                                    />
                                    <span className="text-xl sm:text-2xl font-mono font-bold text-zinc-500 mt-2">:</span>
                                    <TimeRollerColumn
                                        value={endMinute}
                                        min={0}
                                        max={59}
                                        onChange={setEndMinute}
                                        label="Menit"
                                    />
                                </div>
                            </div>
                        </div>
                        {isInvalidTime ? (
                            <div className="text-[11px] text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-lg p-2 text-center font-medium">
                                ⚠️ Jam mulai ({String(startHour).padStart(2, '0')}:{String(startMinute).padStart(2, '0')}) tidak boleh melebihi jam selesai ({String(endHour).padStart(2, '0')}:{String(endMinute).padStart(2, '0')})
                            </div>
                        ) : (
                            <p className="text-[11px] h-[34.5px] text-zinc-500 text-center">
                                💡 Putar roda mouse ke atas/bawah pada angka atau klik panah untuk mengganti angka satu per satu
                            </p>
                        )}
                    </div>
                )}

                {/* Footer with Summary & Actions */}
                <div className="p-3 bg-zinc-900/60 border-t border-zinc-800/80 flex flex-row items-center justify-between text-xs">
                    {/* <div className=""> */}
                    {selectionSummary}
                    {/* </div> */}

                    <div className="flex items-center justify-end gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-3 py-1.5 rounded-lg border border-zinc-800 hover:bg-zinc-800/70 text-zinc-400 hover:text-zinc-200 font-medium transition cursor-pointer"
                        >
                            Batal
                        </button>
                        <button
                            type="button"
                            disabled={mode === 'time' && isInvalidTime}
                            onClick={handleApply}
                            className={`px-4 py-1.5 rounded-lg font-semibold shadow-md transition cursor-pointer ${mode === 'time' && isInvalidTime ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed opacity-50' : 'bg-sky-500 hover:bg-sky-400 text-white shadow-sky-500/25'}`}
                        >
                            Terapkan
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
