import { LeaderboardTable } from '../components/LeaderboardTable'

export function LeaderboardPage() {
  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900">Leaderboard</h1>
        <p className="text-sm text-gray-500 mt-1">
          Rankings update in real time as qualifying submissions come in.
        </p>
      </div>

      {/* Points legend */}
      <div className="flex flex-wrap gap-3 mb-5 text-sm">
        <span className="bg-gray-100 text-gray-700 px-3 py-1.5 rounded-full">
          Phase 1 · <strong>10 pts</strong>
        </span>
        <span className="bg-gray-100 text-gray-700 px-3 py-1.5 rounded-full">
          Phase 2 · <strong>10 pts</strong>
        </span>
        <span className="bg-gray-100 text-gray-700 px-3 py-1.5 rounded-full">
          Phase 3 Workshop · <strong>50 pts</strong>
        </span>
      </div>

      <LeaderboardTable />
    </div>
  )
}
