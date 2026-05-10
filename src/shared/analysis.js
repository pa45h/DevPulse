import {
  defaultDeveloperId,
  defaultMonth,
  developers,
  monthlyFacts,
  months
} from './data.js';

const roundOne = (value) => Math.round(value * 10) / 10;

const formatPercent = (value) => `${roundOne(value).toFixed(1)}%`;

const formatSigned = (value, suffix = '') => {
  const rounded = roundOne(value).toFixed(1);
  const prefix = value > 0 ? '+' : '';
  return `${prefix}${rounded}${suffix}`;
};

const getDeveloperById = (developerId) => {
  const developer = developers.find((entry) => entry.developerId === developerId);

  if (!developer) {
    throw new Error(`Unknown developer: ${developerId}`);
  }

  return developer;
};

const getMonthlyFact = (developerId, month) => {
  const fact = monthlyFacts.find(
    (entry) => entry.developerId === developerId && entry.month === month
  );

  if (!fact) {
    throw new Error(`No fact found for ${developerId} in ${month}`);
  }

  return fact;
};

const average = (items, accessor) => {
  if (items.length === 0) {
    return 0;
  }

  const total = items.reduce((sum, item) => sum + accessor(item), 0);
  return total / items.length;
};

const getTeamFacts = (teamName, month) =>
  monthlyFacts.filter((entry) => entry.teamName === teamName && entry.month === month);

const buildStory = (fact) => {
  if (fact.patternHint === 'Needs review') {
    return `${fact.developerName} is delivering, but the month is slow enough that scope, batching, or handoff friction is probably hiding inside the process. The right move is to find the bottleneck before asking for more throughput.`;
  }

  if (fact.patternHint === 'Quality watch') {
    return `${fact.developerName} is moving work through the pipeline, but the escaped-bug signal says the team should tighten one quality gate before the next speed push. The story here is not "work harder"; it is "make the same flow safer."`;
  }

  return `${fact.developerName} looks steady against the team baseline. The delivery path is predictable, so the main job is to keep the current cadence and watch for any drift in lead time or quality.`;
}; 

const buildNextSteps = (fact, teamAverages) => {
  const steps = [];
  const leadGap = fact.avgLeadTimeDays - teamAverages.avgLeadTimeDays;
  const cycleGap = fact.avgCycleTimeDays - teamAverages.avgCycleTimeDays;

  if (fact.bugRatePct > 0) {
    steps.push('Trace the escaped bug to the exact handoff or test gap, then add one guardrail there.');
  }

  if (leadGap > 0.4) {
    steps.push('Separate review wait from deployment delay so the slow step is visible before changing process.');
  }

  if (cycleGap > 0.4) {
    steps.push('Trim ticket scope or split the work so the active cycle time drops on the next month.');
  }

  if (steps.length === 0) {
    steps.push('Keep the current flow, and only intervene if bug rate or lead time starts drifting up.');
    steps.push('Use the next month as a baseline check rather than a process overhaul.');
  }

  while (steps.length < 2) {
    steps.push('Keep one eye on the same signal next month so the team notices drift early.');
  }

  return steps.slice(0, 2);
};

const getSignal = (fact) => {
  if (fact.patternHint === 'Needs review') {
    return 'Needs review';
  }

  if (fact.patternHint === 'Quality watch') {
    return 'Quality watch';
  }

  return 'Healthy flow';
};

const buildEvidence = (fact, teamAverages) => [
  {
    label: 'Lead time',
    value: `${fact.avgLeadTimeDays.toFixed(1)} days`,
    note: `${formatSigned(fact.avgLeadTimeDays - teamAverages.avgLeadTimeDays, ' vs team')}`
  },
  {
    label: 'Cycle time',
    value: `${fact.avgCycleTimeDays.toFixed(1)} days`,
    note: `${formatSigned(fact.avgCycleTimeDays - teamAverages.avgCycleTimeDays, ' vs team')}`
  },
  {
    label: 'Bug rate',
    value: formatPercent(fact.bugRatePct),
    note: `${formatSigned(fact.bugRatePct - teamAverages.bugRatePct, ' vs team')}`
  }
];

export const getBootstrap = () => ({
  developers,
  months,
  defaultDeveloperId,
  defaultMonth
});

export const getDeveloperProfile = (developerId, month) => {
  const developer = getDeveloperById(developerId);
  const fact = getMonthlyFact(developerId, month);
  const teamFacts = getTeamFacts(developer.teamName, month);
  const teamAverages = {
    avgLeadTimeDays: roundOne(average(teamFacts, (entry) => entry.avgLeadTimeDays)),
    avgCycleTimeDays: roundOne(average(teamFacts, (entry) => entry.avgCycleTimeDays)),
    bugRatePct: roundOne(average(teamFacts, (entry) => entry.bugRatePct))
  };

  return {
    developer,
    month,
    signal: getSignal(fact),
    story: buildStory(fact, teamAverages),
    nextSteps: buildNextSteps(fact, teamAverages),
    evidence: buildEvidence(fact, teamAverages),
    metrics: {
      leadTimeDays: fact.avgLeadTimeDays,
      cycleTimeDays: fact.avgCycleTimeDays,
      prThroughput: fact.mergedPrs,
      deploymentFrequency: fact.prodDeployments,
      bugRatePct: fact.bugRatePct,
      issuesDone: fact.issuesDone,
      escapedBugs: fact.escapedBugs
    },
    teamAverages,
    monthlyContext: {
      issuesDone: fact.issuesDone,
      mergedPrs: fact.mergedPrs,
      prodDeployments: fact.prodDeployments,
      escapedBugs: fact.escapedBugs
    }
  };
};

export const getDeveloperMonths = (developerId) =>
  monthlyFacts
    .filter((entry) => entry.developerId === developerId)
    .map((entry) => entry.month)
    .sort();

export const getManagerSummaries = (month) => {
  const uniqueManagers = [...new Set(developers.map((developer) => developer.managerId))];

  return uniqueManagers
    .map((managerId) => {
      const managerFacts = monthlyFacts.filter(
        (entry) => entry.managerId === managerId && entry.month === month
      );

      if (managerFacts.length === 0) {
        return null;
      }

      const managerInfo = developers.find((entry) => entry.managerId === managerId);
      const teamSize = new Set(managerFacts.map((entry) => entry.developerId)).size;
      const avgLeadTimeDays = roundOne(average(managerFacts, (entry) => entry.avgLeadTimeDays));
      const avgCycleTimeDays = roundOne(average(managerFacts, (entry) => entry.avgCycleTimeDays));
      const avgBugRatePct = roundOne(average(managerFacts, (entry) => entry.bugRatePct));
      const signal = avgBugRatePct >= 15 || avgLeadTimeDays > 4.5 || avgCycleTimeDays > 6.0
        ? 'Watch bottlenecks'
        : 'Healthy flow';

      return {
        managerId,
        managerName: managerInfo?.managerName ?? managerId,
        month,
        teamSize,
        avgLeadTimeDays,
        avgCycleTimeDays,
        avgBugRatePct,
        signal,
        teamMembers: managerFacts.map((entry) => entry.developerName).join(', ')
      };
    })
    .filter(Boolean)
    .sort((left, right) => left.managerName.localeCompare(right.managerName));
};

export const getDeveloperOptions = () => developers;

export const getSummaryCardTone = (signal) => {
  if (signal === 'Needs review') {
    return 'danger';
  }

  if (signal === 'Watch bottlenecks' || signal === 'Quality watch') {
    return 'warning';
  }

  return 'good';
};