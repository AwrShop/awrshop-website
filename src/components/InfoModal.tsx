import { X } from 'lucide-react';
import type { StorePage } from '../types';

interface InfoModalProps {
  page: StorePage | null;
  onClose: () => void;
}

export function InfoModal({ page, onClose }: InfoModalProps) {
  if (!page) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative w-full max-w-lg bg-surface rounded-3xl shadow-2xl overflow-hidden max-h-[85vh] flex flex-col fade-in">
        <div className="px-5 py-4 hero-gradient text-white flex items-center justify-between shrink-0">
          <h3 className="font-display text-xl font-bold">{page.title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-8 h-8 rounded-full bg-white/20 hover:bg-white/30 flex items-center justify-center transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto text-sm text-ink/90 leading-relaxed whitespace-pre-line">
          {page.content}
        </div>
      </div>
    </div>
  );
}
