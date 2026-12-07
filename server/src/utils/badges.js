// Badges are derived from a member's public activity on every request, so they
// can never drift from the data and need no storage. Display names live in the
// client; the API only returns codes and progress.

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
// Weeks start on Monday in Vietnam time (UTC+7).
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;
// 1970-01-05 was a Monday.
const FIRST_MONDAY_MS = Date.UTC(1970, 0, 5);

export const BADGE_RULES = [
  { code: 'first-recipe', metric: 'publicRecipes', target: 1 },
  { code: 'recipe-author', metric: 'publicRecipes', target: 10 },
  { code: 'first-cooksnap', metric: 'cooksnaps', target: 1 },
  { code: 'cooksnap-fan', metric: 'cooksnaps', target: 20 },
  { code: 'weekly-streak', metric: 'longestCooksnapStreakWeeks', target: 4 },
  { code: 'challenger', metric: 'challengesJoined', target: 1 },
  { code: 'challenge-veteran', metric: 'challengesJoined', target: 5 },
  { code: 'critic', metric: 'ratingsGiven', target: 10 },
  { code: 'five-star-chef', metric: 'topRatedRecipes', target: 1 },
  { code: 'crowd-favorite', metric: 'totalSaves', target: 50 },
  { code: 'community-star', metric: 'followers', target: 10 },
];

export function weekIndex(date) {
  const time = new Date(date).getTime() + VIETNAM_OFFSET_MS;
  return Math.floor((time - FIRST_MONDAY_MS) / WEEK_MS);
}

// Longest run of consecutive calendar weeks containing at least one date.
export function longestWeeklyStreak(dates) {
  const weeks = [...new Set(dates.map(weekIndex))].sort((a, b) => a - b);
  let longest = 0;
  let current = 0;
  let previous = null;
  for (const week of weeks) {
    current = previous !== null && week === previous + 1 ? current + 1 : 1;
    longest = Math.max(longest, current);
    previous = week;
  }
  return longest;
}

export function evaluateBadges(stats) {
  const badges = BADGE_RULES.map((rule) => {
    const value = Math.max(0, Number(stats[rule.metric]) || 0);
    return {
      code: rule.code,
      earned: value >= rule.target,
      progress: { current: Math.min(value, rule.target), target: rule.target },
    };
  });
  return { badges, earnedCount: badges.filter((badge) => badge.earned).length, total: badges.length };
}
