import type { FormEvent } from 'react';
import { motion } from 'framer-motion';

// Примеры-подсказки для быстрого старта.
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
      <form onSubmit={onSubmit} className="form-row">
        <motion.input
          placeholder="например: ментор по JavaScript..."
          value={wish}
          onChange={e => onWishChange(e.target.value)}
          disabled={loading}
          whileFocus={{
            boxShadow: '0 0 0 2px var(--accent)',
          }}
        />
        <motion.button
          type="submit"
          disabled={loading}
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
        <div className="ideas">
          {IDEAS.map(idea => (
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
