import { useIsFetching } from '@tanstack/react-query';
import { AnimatePresence, motion } from 'framer-motion';

/** Thin bar at the top edge while data loads; short loads never show it. */
export function LoadingBar() {
  const loading =
    useIsFetching({
      // The unread count is polled in the background
      predicate: (query) => query.queryKey[1] !== 'unread-count',
    }) > 0;

  return (
    <AnimatePresence>
      {loading && (
        <motion.div
          aria-hidden="true"
          initial={{ scaleX: 0, opacity: 1 }}
          animate={{
            scaleX: 0.85,
            transition: { delay: 0.2, duration: 6, ease: [0.1, 0.8, 0.2, 1] },
          }}
          exit={{
            scaleX: 1,
            opacity: 0,
            transition: { duration: 0.25, opacity: { delay: 0.15 } },
          }}
          className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-0.5 origin-left bg-gradient-to-r from-brand-500 to-cyan-400"
        />
      )}
    </AnimatePresence>
  );
}
