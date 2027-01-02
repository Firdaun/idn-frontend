import { useEffect } from 'react';

export default function ImagePreviewOverlay({ preview, onClose }) {
    useEffect(() => {
        if (!preview) return;
        const onKeyDown = (e) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [preview, onClose]);

    if (!preview) return null;

    return (
        <div
            className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={onClose}
        >
            <button
                type="button"
                onClick={onClose}
                className="absolute top-4 right-4 w-10 h-10 rounded-full bg-zinc-900/80 border border-zinc-700 text-zinc-200 hover:bg-zinc-800 hover:text-white flex items-center justify-center text-xl cursor-pointer transition"
                title="Tutup"
            >
                <span className="-translate-y-0.5">×</span>
            </button>

            <div
                className="flex flex-col items-center gap-3 max-w-[90vw] max-h-[90vh]"
                onClick={(e) => e.stopPropagation()}
            >
                <img
                    src={preview.url}
                    alt={preview.name}
                    className="max-w-[90vw] max-h-[80vh]"
                />
            </div>
        </div>
    );
}