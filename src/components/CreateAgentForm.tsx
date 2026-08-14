import type { FormEvent } from 'react';
import { motion } from 'framer-motion';

const IDEAS = [
  'ментор по JavaScript',
  'помощник по Git и GitHub',
  'мотиватор для завершения проекта',
  'эксперт по CSS-анимациям',
];

type CreateAgentFormProps = {
  wish: string;
  onWishChange: (wish: string) => void;
  loading: boolean;
  onSubmit: (e: FormEvent) => void;
};

export function CreateAgentForm({ wish, onWishChange, loading, onSubmit }: CreateAgentFormProps) {
  return (
    <>
      <form onSubmit={onSubmit} className="form-row gap-3">
        <motion.input
          placeholder="например: ментор по JavaScript..."
          value={wish}
          onChange={(e) => onWishChange(e.target.value)}
          disabled={loading}
          whileFocus={{
            boxShadow: '0 0 0 2px var(--accent)',
          }}
          className="flex-1"
        />
        <motion.button
          type="submit"
          disabled={loading || !wish.trim()}
          whileHover={{ scale: 1.03, y: -1 }}
          whileTap={{ scale: 0.97 }}
          transition={{ type: 'spring', stiffness: 400, damping: 17 }}
        >
          {loading ? <span className="spinner" /> : null}
          {loading ? 'Создаю…' : 'Создать'}
        </motion.button>
      </form>

      {/* Быстрые идеи */}
      {!wish && !loading && (
        <div className="ideas mt-3">
          <p className="text-white/50 text-sm mb-2">Или выбери идею:</p>
          {IDEAS.map((idea) => (
            <motion.button
              key={idea}
              type="button"
              className="idea-chip"
              onClick={() => onWishChange(idea)}
              whileHover={{ y: -2, scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
            >
              {idea}
            </motion.button>
          ))}
        </div>
      )}
    </>
  );
}
