import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type useJournalArchive from './useJournalArchive';

type Archive = ReturnType<typeof useJournalArchive>;
interface RowProps {
  entry: Archive['entries'][number];
  selected: boolean;
  actions: ReactNode;
}

const JournalArchiveRow = ({ entry, selected, actions }: RowProps) => {
  const title = entry.title || entry.body.trim().split('\n')[0].slice(0, 60) || 'Untitled entry';
  return (
    <li
      className={`group rounded-xl border ${selected ? 'border-indigo/30 bg-indigo/5' : 'border-gray-100 bg-white'}`}
    >
      <div className="flex items-center">
        <Link
          to={`/app/journal/${entry.id}`}
          aria-current={selected ? 'page' : undefined}
          className="min-w-0 flex-1 rounded-xl p-4 focus-visible:ring-2 focus-visible:ring-indigo"
        >
          <span className="block truncate font-medium text-navy">{title}</span>
          <span className="mt-1 block text-xs text-gray-500">{entry.entryDate}</span>
          {entry.needsAttention && <span className="text-xs text-rose-700">Needs attention</span>}
        </Link>
        {actions}
      </div>
    </li>
  );
};

export default JournalArchiveRow;
