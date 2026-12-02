// test_optimizer.js
function solveBinaryMatrix(rowSums, colTargets) {
  const R = rowSums.length;
  const M = colTargets.length;
  const remCol = [...colTargets];
  const matrix = Array.from({ length: R }, () => Array(M).fill(0));

  const rowIndices = Array.from({ length: R }, (_, i) => i)
    .sort((a, b) => rowSums[b] - rowSums[a]);

  for (const r of rowIndices) {
    const needed = rowSums[r];
    if (needed === 0) continue;

    const candidates = [];
    for (let c = 0; c < M; c++) {
      if (remCol[c] > 0) candidates.push(c);
    }

    candidates.sort((a, b) => remCol[b] - remCol[a] || a - b);

    if (candidates.length < needed) {
      throw new Error(`Cannot satisfy binary matrix: row ${r} needs ${needed}, but only ${candidates.length} candidate columns available.`);
    }

    const chosen = candidates.slice(0, needed);
    for (const c of chosen) {
      matrix[r][c] = 1;
      remCol[c]--;
    }
  }

  for (let c = 0; c < M; c++) {
    let colSum = 0;
    for (let r = 0; r < R; r++) colSum += matrix[r][c];
    if (colSum !== colTargets[c]) {
      throw new Error(`Matrix column ${c} sum mismatch: expected ${colTargets[c]}, got ${colSum}`);
    }
  }

  return matrix;
}

function computeBoundedTargets(totalToDistribute, bounds) {
  const M = bounds.length;
  const target = Math.min(totalToDistribute, bounds.reduce((a, b) => a + b, 0));
  const res = new Array(M).fill(0);
  let remaining = target;
  let active = Array.from({ length: M }, (_, i) => i);
  while (active.length > 0 && remaining > 0) {
    const share = remaining / active.length;
    const capped = active.filter(i => bounds[i] <= share);
    if (capped.length > 0) {
      for (const i of capped) {
        res[i] = bounds[i];
        remaining -= bounds[i];
      }
      active = active.filter(i => bounds[i] > share);
    } else {
      const base = Math.floor(remaining / active.length);
      const rem = remaining % active.length;
      for (let k = 0; k < active.length; k++) {
        const i = active[k];
        res[i] = base + (k < rem ? 1 : 0);
      }
      remaining = 0;
      break;
    }
  }
  return res;
}

function optimizeMarches({
  infantry = 0,
  cavalry = 0,
  archers = 0,
  marchCount = 5,
  maxTroopsPerMarch = 80000,
  customCapacities = null,
  archerThreshold = 100 / 3,
  nonArcherStrategy = 'BALANCED',
  minInfantryMode = null,
  minInfantryPct = 0,
  maxArcherPct = 100,
  allianceJoinerCap = null
}) {
  const inf = Math.max(0, Math.floor(Number(infantry) || 0));
  const cav = Math.max(0, Math.floor(Number(cavalry) || 0));
  const arc = Math.max(0, Math.floor(Number(archers) || 0));
  let capacities;
  let isUniform = true;

  if (Array.isArray(customCapacities) && customCapacities.length > 0) {
    capacities = customCapacities.map(c => Math.max(1, Math.floor(Number(c) || 1)));
    isUniform = capacities.every(c => c === capacities[0]);
  } else {
    const M_val = Math.max(1, Math.floor(Number(marchCount) || 1));
    const C_val = Math.max(1, Math.floor(Number(maxTroopsPerMarch) || 1));
    capacities = new Array(M_val).fill(C_val);
  }

  const capLimit = (allianceJoinerCap !== null && allianceJoinerCap !== undefined && Number(allianceJoinerCap) > 0)
    ? Math.max(1, Math.floor(Number(allianceJoinerCap)))
    : null;
  if (capLimit !== null) {
    capacities = capacities.map(c => Math.min(c, capLimit));
    isUniform = capacities.every(c => c === capacities[0]);
  }

  const M = capacities.length;
  const C = capacities[0];
  const threshPct = Math.max(0, Math.min(100, Number(archerThreshold) || (100 / 3)));

  const totalCapacity = capacities.reduce((a, b) => a + b, 0);
  const totalAvailable = inf + cav + arc;
  const thresholdArchers = totalCapacity * (threshPct / 100);

  const mode = (arc <= thresholdArchers) ? 'BALANCED' : 'ARCHER_PRIORITY';

  const totalDeployed = Math.min(totalAvailable, totalCapacity);
  const availableNonArchers = inf + cav;

  const rawMaxArcPct = (maxArcherPct === null || maxArcherPct === undefined) ? 100 : Number(maxArcherPct);
  const capArcPct = Math.max(0, Math.min(100, isNaN(rawMaxArcPct) ? 100 : rawMaxArcPct));
  let deployedArchers;
  if (capArcPct >= 100) {
    deployedArchers = Math.min(arc, totalCapacity);
  } else {
    const targetMaxArchers = Math.round(totalDeployed * (capArcPct / 100));
    const minArchersNeededToFill = Math.max(0, totalDeployed - availableNonArchers);
    const allowedArchers = Math.max(targetMaxArchers, minArchersNeededToFill);
    deployedArchers = Math.min(arc, Math.min(totalCapacity, allowedArchers));
  }
  const reserveArchers = arc - deployedArchers;
  const neededNonArchers = totalDeployed - deployedArchers;

  const effMinInfMode = (minInfantryMode === null || minInfantryMode === undefined)
    ? ((Number(minInfantryPct) > 0) ? 'PERCENT' : 'NONE')
    : minInfantryMode;

  let deployedInfantry = 0;
  let deployedCavalry = 0;

  if (availableNonArchers > 0 && neededNonArchers > 0) {
    if (nonArcherStrategy === 'CAVALRY_PRIORITY') {
      let guaranteedInf = 0;
      if (effMinInfMode === 'ONE_PER_MARCH') {
        guaranteedInf = Math.min(inf, Math.min(neededNonArchers, M));
      } else if (effMinInfMode === 'TOTAL_PERCENT') {
        const pct = Math.max(0, Math.min(50, Number(minInfantryPct) || 0));
        const maxAllowedInf = Math.floor(neededNonArchers / 2);
        const targetInf = Math.round(totalDeployed * (pct / 100));
        guaranteedInf = Math.min(inf, Math.min(maxAllowedInf, targetInf));
      } else if (effMinInfMode === 'PERCENT') {
        const pct = Math.max(0, Math.min(50, Number(minInfantryPct) || 0));
        const maxAllowedInf = Math.floor(neededNonArchers / 2);
        const targetInf = Math.round(neededNonArchers * (pct / 100));
        guaranteedInf = Math.min(inf, Math.min(maxAllowedInf, targetInf));
      } else {
        guaranteedInf = 0;
      }

      const remForCav = neededNonArchers - guaranteedInf;
      deployedCavalry = Math.min(cav, remForCav);
      deployedInfantry = neededNonArchers - deployedCavalry;
    } else {
      let idealInf = 0;
      if (neededNonArchers % 2 === 1) {
        idealInf = inf >= cav ? Math.floor((neededNonArchers + 1) / 2) : Math.floor(neededNonArchers / 2);
      } else {
        idealInf = Math.floor(neededNonArchers / 2);
      }

      const minInf = Math.max(0, neededNonArchers - cav);
      const maxInf = Math.min(inf, neededNonArchers);
      deployedInfantry = Math.max(minInf, Math.min(maxInf, idealInf));
      deployedCavalry = neededNonArchers - deployedInfantry;
    }
  }

  const reserveInfantry = inf - deployedInfantry;
  const reserveCavalry = cav - deployedCavalry;
  const totalReserve = reserveInfantry + reserveCavalry + reserveArchers;

  const marches = [];

  if (isUniform) {
    const deployedTypes = [deployedInfantry, deployedCavalry, deployedArchers];
    const baseTypes = deployedTypes.map(d => Math.floor(d / M));
    const remTypes = deployedTypes.map(d => d % M);

    const baseMarchTotal = Math.floor(totalDeployed / M);
    const remMarchTotal = totalDeployed % M;

    const baseSum = baseTypes[0] + baseTypes[1] + baseTypes[2];
    const K = baseMarchTotal - baseSum;

    const colTargets = [];
    for (let i = 0; i < M; i++) {
      colTargets.push(i < remMarchTotal ? K + 1 : K);
    }

    const matrix = solveBinaryMatrix(remTypes, colTargets);

    for (let i = 0; i < M; i++) {
      const mInf = baseTypes[0] + matrix[0][i];
      const mCav = baseTypes[1] + matrix[1][i];
      const mArc = baseTypes[2] + matrix[2][i];
      const mTotal = mInf + mCav + mArc;
      marches.push({
        number: i + 1,
        infantry: mInf,
        cavalry: mCav,
        archers: mArc,
        total: mTotal,
        capacity: capacities[i],
        utilizationPct: capacities[i] > 0 ? (mTotal / capacities[i]) * 100 : 0,
        archerPct: mTotal > 0 ? (mArc / mTotal) * 100 : 0,
        infantryPct: mTotal > 0 ? (mInf / mTotal) * 100 : 0,
        cavalryPct: mTotal > 0 ? (mCav / mTotal) * 100 : 0
      });
    }
  } else {
    const marchTargets = computeBoundedTargets(totalDeployed, capacities);
    const archersPerMarch = computeBoundedTargets(deployedArchers, marchTargets);
    const nonArcherTargets = marchTargets.map((t, i) => t - archersPerMarch[i]);

    const totalNonArchers = deployedInfantry + deployedCavalry;
    const infantryPerMarch = new Array(M).fill(0);
    const cavalryPerMarch = new Array(M).fill(0);

    if (totalNonArchers > 0) {
      const exactInf = nonArcherTargets.map(n => (n * deployedInfantry) / totalNonArchers);
      const baseInf = exactInf.map(e => Math.floor(e));
      const remInf = exactInf.map((e, idx) => ({ idx, rem: e - Math.floor(e) }));
      
      let allocatedInf = baseInf.reduce((a, b) => a + b, 0);
      let deficit = deployedInfantry - allocatedInf;
      
      remInf.sort((a, b) => b.rem - a.rem || a.idx - b.idx);
      for (let k = 0; k < deficit; k++) {
        baseInf[remInf[k].idx]++;
      }
      
      for (let i = 0; i < M; i++) {
        infantryPerMarch[i] = baseInf[i];
        cavalryPerMarch[i] = nonArcherTargets[i] - baseInf[i];
      }
    }

    for (let i = 0; i < M; i++) {
      const mInf = infantryPerMarch[i];
      const mCav = cavalryPerMarch[i];
      const mArc = archersPerMarch[i];
      const mTotal = marchTargets[i];
      marches.push({
        number: i + 1,
        infantry: mInf,
        cavalry: mCav,
        archers: mArc,
        total: mTotal,
        capacity: capacities[i],
        utilizationPct: capacities[i] > 0 ? (mTotal / capacities[i]) * 100 : 0,
        archerPct: mTotal > 0 ? (mArc / mTotal) * 100 : 0,
        infantryPct: mTotal > 0 ? (mInf / mTotal) * 100 : 0,
        cavalryPct: mTotal > 0 ? (mCav / mTotal) * 100 : 0
      });
    }
  }

  const archerCapacityShare = totalCapacity > 0 ? (deployedArchers / totalCapacity) * 100 : 0;
  const archerDeployedShare = totalDeployed > 0 ? (deployedArchers / totalDeployed) * 100 : 0;
  const archerUtilization = arc > 0 ? (deployedArchers / arc) * 100 : 100;
  const reference80Percent = Math.round(totalCapacity * 0.8);
  const distanceToThreshold = Math.max(0, thresholdArchers - arc);
  const distanceTo80Percent = Math.max(0, reference80Percent - arc);

  const sumInf = marches.reduce((acc, m) => acc + m.infantry, 0);
  const sumCav = marches.reduce((acc, m) => acc + m.cavalry, 0);
  const sumArc = marches.reduce((acc, m) => acc + m.archers, 0);
  const marchTotals = marches.map(m => m.total);

  const errors = [];
  if (sumInf !== deployedInfantry) errors.push(`Infantry sum mismatch: ${sumInf} !== ${deployedInfantry}`);
  if (sumCav !== deployedCavalry) errors.push(`Cavalry sum mismatch: ${sumCav} !== ${deployedCavalry}`);
  if (sumArc !== deployedArchers) errors.push(`Archer sum mismatch: ${sumArc} !== ${deployedArchers}`);
  for (let i = 0; i < M; i++) {
    if (marches[i].total > capacities[i]) errors.push(`March ${i+1} exceeds capacity: ${marches[i].total} > ${capacities[i]}`);
  }
  if (isUniform) {
    const maxMarch = Math.max(...marchTotals);
    const minMarch = Math.min(...marchTotals);
    if (maxMarch - minMarch > 1) errors.push(`March difference > 1: max ${maxMarch}, min ${minMarch}`);
  } else {
    const unconstrained = marchTotals.filter((tot, i) => tot < capacities[i]);
    if (unconstrained.length > 0) {
      const maxU = Math.max(...unconstrained);
      const minU = Math.min(...unconstrained);
      if (maxU - minU > 1) errors.push(`Unconstrained march difference > 1: max ${maxU}, min ${minU}`);
    }
  }
  if (errors.length > 0) {
    throw new Error('Validation errors: ' + errors.join('; '));
  }

  return {
    mode,
    allianceJoinerCap: capLimit,
    totalCapacity,
    totalAvailable,
    totalDeployed,
    reserve: {
      infantry: reserveInfantry,
      cavalry: reserveCavalry,
      archers: reserveArchers,
      total: totalReserve
    },
    marches,
    metrics: {
      archerCapacityShare,
      archerDeployedShare,
      archerUtilization,
      thresholdArchers,
      thresholdPct: threshPct,
      reference80Percent,
      distanceToThreshold,
      distanceTo80Percent,
      isArcherReserveUnavoidable: reserveArchers > 0 && deployedArchers === totalCapacity
    },
    validation: {
      valid: errors.length === 0,
      errors
    }
  };
}

function assignTiersToMarches({ marches, leaderMarch = null, highTierPool = null }) {
  if (!highTierPool) return { leaderTiers: null, marchTiers: marches.map(() => null), remainingHighTier: null };
  let remInf = Math.max(0, Math.floor(Number(highTierPool.infantry) || 0));
  let remCav = Math.max(0, Math.floor(Number(highTierPool.cavalry) || 0));
  let remArc = Math.max(0, Math.floor(Number(highTierPool.archers) || 0));

  const takeTier = (reqInf, reqCav, reqArc) => {
    const hInf = Math.min(reqInf, remInf);
    const hCav = Math.min(reqCav, remCav);
    const hArc = Math.min(reqArc, remArc);
    remInf -= hInf;
    remCav -= hCav;
    remArc -= hArc;
    return {
      high: { infantry: hInf, cavalry: hCav, archers: hArc, total: hInf + hCav + hArc },
      low: {
        infantry: reqInf - hInf,
        cavalry: reqCav - hCav,
        archers: reqArc - hArc,
        total: (reqInf - hInf) + (reqCav - hCav) + (reqArc - hArc)
      }
    };
  };

  const leaderTiers = leaderMarch ? takeTier(leaderMarch.infantry, leaderMarch.cavalry, leaderMarch.archers) : null;
  const marchTiers = marches.map(m => takeTier(m.infantry, m.cavalry, m.archers));
  return {
    leaderTiers,
    marchTiers,
    remainingHighTier: { infantry: remInf, cavalry: remCav, archers: remArc }
  };
}

// Run node test suite
console.log("--- Running Node.js Full Regression Test Suite ---");

// Test A
const tA = optimizeMarches({ infantry: 104249, cavalry: 103627, archers: 107603, marchCount: 5, maxTroopsPerMarch: 80000 });
console.assert(tA.mode === 'BALANCED', 'Test A Mode');
console.assert(tA.totalDeployed === 315479, 'Test A Deployed');
console.assert(tA.reserve.total === 0, 'Test A Reserve');
console.assert(tA.validation.valid, 'Test A Validation');
console.log("Test A (User Example) passed!");

// Test B
const tB = optimizeMarches({ infantry: 150000, cavalry: 150000, archers: 150000, marchCount: 5, maxTroopsPerMarch: 80000 });
console.assert(tB.mode === 'ARCHER_PRIORITY', 'Test B Mode');
console.assert(tB.totalDeployed === 400000, 'Test B Deployed');
console.assert(tB.reserve.total === 50000, 'Test B Reserve');
console.assert(tB.marches.every(m => m.archers === 30000), 'Test B March Archers');
console.assert(tB.marches.every(m => m.infantry === 25000), 'Test B March Inf');
console.assert(tB.marches.every(m => m.cavalry === 25000), 'Test B March Cav');
console.log("Test B (150K Archer) passed!");

// Test C
const tC = optimizeMarches({ infantry: 100000, cavalry: 100000, archers: 240000, marchCount: 5, maxTroopsPerMarch: 80000 });
console.assert(tC.marches.every(m => m.archers === 48000), 'Test C Archers');
console.assert(tC.marches.every(m => m.infantry === 16000), 'Test C Inf');
console.assert(tC.marches.every(m => m.cavalry === 16000), 'Test C Cav');
console.log("Test C (240K Archer) passed!");

// Test D
const tD = optimizeMarches({ infantry: 50000, cavalry: 50000, archers: 320000, marchCount: 5, maxTroopsPerMarch: 80000 });
console.assert(tD.marches.every(m => m.archers === 64000), 'Test D Archers');
console.assert(tD.marches.every(m => m.infantry === 8000), 'Test D Inf');
console.assert(tD.marches.every(m => m.cavalry === 8000), 'Test D Cav');
console.log("Test D (320K Archer / 10-10-80) passed!");

// Test E
const tE = optimizeMarches({ infantry: 150000, cavalry: 150000, archers: 150000, marchCount: 5, maxTroopsPerMarch: 80000 });
console.assert(tE.totalDeployed === 400000, 'Test E Deployed');
console.assert(tE.reserve.total === 50000, 'Test E Reserve');
console.assert(tE.marches.every(m => m.total === 80000), 'Test E March Sizes');
console.log("Test E (Capacity Cap) passed!");

// Test F
const tF = optimizeMarches({ infantry: 100000, cavalry: 100000, archers: 400000, marchCount: 5, maxTroopsPerMarch: 100000 });
console.assert(tF.totalCapacity === 500000, 'Test F Capacity');
console.assert(Math.abs(tF.metrics.thresholdArchers - 500000 / 3) < 0.01, 'Test F Threshold');
console.assert(tF.marches.every(m => m.archers === 80000), 'Test F Archers');
console.assert(tF.marches.every(m => m.total === 100000), 'Test F Total');
console.log("Test F (Dynamic 100K Rule) passed!");

// Test G
const tG = optimizeMarches({ infantry: 80000, cavalry: 80000, archers: 160000, marchCount: 4, maxTroopsPerMarch: 80000 });
console.assert(tG.totalCapacity === 320000, 'Test G Capacity');
console.assert(tG.marches.length === 4, 'Test G Length');
console.assert(tG.marches.every(m => m.total === 80000), 'Test G March Sizes');
console.log("Test G (4 Marches) passed!");

// Test G2 (6 Marches x 80K)
const tG2 = optimizeMarches({ infantry: 150000, cavalry: 150000, archers: 240000, marchCount: 6, maxTroopsPerMarch: 80000 });
console.assert(tG2.totalCapacity === 480000, 'Test G2 Capacity');
console.assert(tG2.marches.length === 6, 'Test G2 Length');
console.assert(tG2.marches.every(m => m.total === 80000), 'Test G2 March Sizes');
console.assert(tG2.marches.every(m => m.archers === 40000), 'Test G2 March Archers');
console.log("Test G2 (6 Marches x 80K) passed!");

// Test H
const tH = optimizeMarches({ infantry: 20000, cavalry: 20000, archers: 40000, marchCount: 1, maxTroopsPerMarch: 80000 });
console.assert(tH.totalCapacity === 80000, 'Test H Capacity');
console.assert(tH.marches.length === 1, 'Test H Length');
console.assert(tH.marches[0].total === 80000, 'Test H March Size');
console.log("Test H (1 March) passed!");

// Test I
const tI1 = optimizeMarches({ infantry: 0, cavalry: 0, archers: 0, marchCount: 5, maxTroopsPerMarch: 80000 });
console.assert(tI1.totalDeployed === 0, 'Test I1 Deployed');
console.assert(tI1.marches.every(m => m.total === 0), 'Test I1 March Sizes');
const tI2 = optimizeMarches({ infantry: 0, cavalry: 50000, archers: 100000, marchCount: 5, maxTroopsPerMarch: 80000 });
console.assert(tI2.reserve.infantry === 0, 'Test I2 Inf');
console.assert(tI2.marches.every(m => m.infantry === 0), 'Test I2 March Inf');
console.log("Test I (Zero Troop Types) passed!");

// Test J
const tJ = optimizeMarches({ infantry: 50000, cavalry: 50000, archers: 450000, marchCount: 5, maxTroopsPerMarch: 80000 });
console.assert(tJ.reserve.archers === 50000, 'Test J Reserve Archers');
console.assert(tJ.metrics.isArcherReserveUnavoidable === true, 'Test J Unavoidable');
console.assert(tJ.marches.every(m => m.archers === 80000), 'Test J Archers 80k');
console.log("Test J (Archers > Capacity) passed!");

// Test K
const tK = optimizeMarches({ infantry: 5000, cavalry: 5000, archers: 5000, marchCount: 5, maxTroopsPerMarch: 80000 });
console.assert(tK.totalDeployed === 15000, 'Test K Deployed');
console.assert(tK.marches.every(m => m.total === 3000), 'Test K March Total');
console.log("Test K (Total Troops < One March) passed!");

// Test L
const tL = optimizeMarches({ infantry: 30000, cavalry: 30000, archers: 40000, marchCount: 5, maxTroopsPerMarch: 80000 });
console.assert(tL.totalDeployed === 100000, 'Test L Deployed');
console.assert(tL.marches.every(m => m.total === 20000), 'Test L March Total');
console.log("Test L (Troops Between 1 and Multiple Marches) passed!");

// Test M
const tM = optimizeMarches({ infantry: 2000000, cavalry: 2000000, archers: 3000000, marchCount: 5, maxTroopsPerMarch: 80000 });
console.assert(tM.totalDeployed === 400000, 'Test M Deployed');
console.assert(tM.reserve.total === 6600000, 'Test M Reserve');
console.assert(tM.marches.every(m => m.total === 80000), 'Test M March Total');
console.log("Test M (Very Large Troop Counts) passed!");

// 1,000 random tests
for (let i = 0; i < 1000; i++) {
  const inf = Math.floor(Math.random() * 500000);
  const cav = Math.floor(Math.random() * 500000);
  const arc = Math.floor(Math.random() * 500000);
  const mc = Math.floor(Math.random() * 8) + 1;
  const maxT = [50000, 80000, 100000, 125000][Math.floor(Math.random() * 4)];
  const res = optimizeMarches({ infantry: inf, cavalry: cav, archers: arc, marchCount: mc, maxTroopsPerMarch: maxT });
  if (!res.validation.valid) {
    console.error("Failed on random input!", res.validation.errors);
    process.exit(1);
  }
}
console.log("1,000 random JS stress tests passed!");

// Targeted Adversarial Tests for New Non-Archer Rule
console.log("--- Running Targeted Adversarial Tests for Non-Archer Rule ---");

// Adv 1: 500k Inf / 250k Cav / 240k Arc (5 x 80k) -> 50/50 split of remaining 160k
const adv1 = optimizeMarches({ infantry: 500000, cavalry: 250000, archers: 240000, marchCount: 5, maxTroopsPerMarch: 80000 });
console.assert(adv1.totalDeployed === 400000, 'Adv 1 Deployed');
console.assert(adv1.marches.reduce((s, m) => s + m.archers, 0) === 240000, 'Adv 1 Archers');
console.assert(adv1.marches.reduce((s, m) => s + m.infantry, 0) === 80000, 'Adv 1 Inf');
console.assert(adv1.marches.reduce((s, m) => s + m.cavalry, 0) === 80000, 'Adv 1 Cav');
console.assert(adv1.marches.every(m => m.archers === 48000), 'Adv 1 March Arc');
console.assert(adv1.marches.every(m => m.infantry === 16000), 'Adv 1 March Inf');
console.assert(adv1.marches.every(m => m.cavalry === 16000), 'Adv 1 March Cav');
console.log("Adv 1 PASSED (Exact 20/20/60 formation achieved)");

// Adv 2: 1M Inf / 1K Cav / 150k Arc (5 x 80k) -> Scarce Cav 100% deployed
const adv2 = optimizeMarches({ infantry: 1000000, cavalry: 1000, archers: 150000, marchCount: 5, maxTroopsPerMarch: 80000 });
console.assert(adv2.totalDeployed === 400000, 'Adv 2 Deployed');
console.assert(adv2.marches.reduce((s, m) => s + m.archers, 0) === 150000, 'Adv 2 Arc');
console.assert(adv2.marches.reduce((s, m) => s + m.cavalry, 0) === 1000, 'Adv 2 Cav All Deployed');
console.assert(adv2.reserve.cavalry === 0, 'Adv 2 Zero Cav Reserve');
console.assert(adv2.marches.reduce((s, m) => s + m.infantry, 0) === 249000, 'Adv 2 Inf');
console.assert(adv2.marches.every(m => m.archers === 30000), 'Adv 2 March Arc');
console.assert(adv2.marches.every(m => m.cavalry === 200), 'Adv 2 March Cav');
console.assert(adv2.marches.every(m => m.infantry === 49800), 'Adv 2 March Inf');
console.log("Adv 2 PASSED (Scarce Cav has 0 reserve)");

// Adv 3: 1K Inf / 1M Cav / 150k Arc (5 x 80k) -> Scarce Inf 100% deployed
const adv3 = optimizeMarches({ infantry: 1000, cavalry: 1000000, archers: 150000, marchCount: 5, maxTroopsPerMarch: 80000 });
console.assert(adv3.totalDeployed === 400000, 'Adv 3 Deployed');
console.assert(adv3.marches.reduce((s, m) => s + m.archers, 0) === 150000, 'Adv 3 Arc');
console.assert(adv3.marches.reduce((s, m) => s + m.infantry, 0) === 1000, 'Adv 3 Inf All Deployed');
console.assert(adv3.reserve.infantry === 0, 'Adv 3 Zero Inf Reserve');
console.assert(adv3.marches.reduce((s, m) => s + m.cavalry, 0) === 249000, 'Adv 3 Cav');
console.assert(adv3.marches.every(m => m.archers === 30000), 'Adv 3 March Arc');
console.assert(adv3.marches.every(m => m.infantry === 200), 'Adv 3 March Inf');
console.assert(adv3.marches.every(m => m.cavalry === 49800), 'Adv 3 March Cav');
console.log("Adv 3 PASSED (Scarce Inf has 0 reserve)");

// Adv 4: 10 Inf / 10 Cav / 300k Arc (5 x 80k) -> Under capacity
const adv4 = optimizeMarches({ infantry: 10, cavalry: 10, archers: 300000, marchCount: 5, maxTroopsPerMarch: 80000 });
console.assert(adv4.totalDeployed === 300020, 'Adv 4 Deployed');
console.assert(adv4.reserve.total === 0, 'Adv 4 Reserve 0');
console.assert(adv4.marches.reduce((s, m) => s + m.infantry, 0) === 10, 'Adv 4 Inf');
console.assert(adv4.marches.reduce((s, m) => s + m.cavalry, 0) === 10, 'Adv 4 Cav');
console.assert(adv4.marches.reduce((s, m) => s + m.archers, 0) === 300000, 'Adv 4 Arc');
console.assert(adv4.marches.every(m => m.total === 60004), 'Adv 4 Total 60004');
console.log("Adv 4 PASSED");

// Adv 5: 300k Inf / 300k Cav / 300k Arc (5 x 80k) -> 50/50 of remaining 100k
const adv5 = optimizeMarches({ infantry: 300000, cavalry: 300000, archers: 300000, marchCount: 5, maxTroopsPerMarch: 80000 });
console.assert(adv5.totalDeployed === 400000, 'Adv 5 Deployed');
console.assert(adv5.marches.reduce((s, m) => s + m.archers, 0) === 300000, 'Adv 5 Arc');
console.assert(adv5.marches.reduce((s, m) => s + m.infantry, 0) === 50000, 'Adv 5 Inf');
console.assert(adv5.marches.reduce((s, m) => s + m.cavalry, 0) === 50000, 'Adv 5 Cav');
console.assert(adv5.marches.every(m => m.archers === 60000), 'Adv 5 March Arc');
console.assert(adv5.marches.every(m => m.infantry === 10000), 'Adv 5 March Inf');
console.assert(adv5.marches.every(m => m.cavalry === 10000), 'Adv 5 March Cav');
console.log("Adv 5 PASSED (12.5 / 12.5 / 75 formation)");

// Adv 6: Boundary 33.3333% threshold continuity check
const adv6a = optimizeMarches({ infantry: 200000, cavalry: 200000, archers: 133333, marchCount: 5, maxTroopsPerMarch: 80000 });
const adv6b = optimizeMarches({ infantry: 200000, cavalry: 200000, archers: 133334, marchCount: 5, maxTroopsPerMarch: 80000 });
console.assert(adv6a.totalDeployed === 400000 && adv6b.totalDeployed === 400000, 'Adv 6 Deployed');
console.assert(adv6a.marches.reduce((s, m) => s + m.archers, 0) === 133333, 'Adv 6a Arc');
console.assert(adv6b.marches.reduce((s, m) => s + m.archers, 0) === 133334, 'Adv 6b Arc');
console.log("Adv 6 PASSED");

// Adv 7: Boundary 80% reference target (10/10/80)
const adv7b = optimizeMarches({ infantry: 100000, cavalry: 100000, archers: 320000, marchCount: 5, maxTroopsPerMarch: 80000 });
console.assert(adv7b.marches.every(m => m.archers === 64000), 'Adv 7b Arc 64k');
console.assert(adv7b.marches.every(m => m.infantry === 8000), 'Adv 7b Inf 8k');
console.assert(adv7b.marches.every(m => m.cavalry === 8000), 'Adv 7b Cav 8k');
console.log("Adv 7 PASSED (10/10/80 emerges naturally)");

// Custom Capacity Test 1: Kemal's Real Scenario (4x80K + 1x71.8K No-Hero)
const kemalTest = optimizeMarches({
  infantry: 124650,
  cavalry: 124651,
  archers: 125112,
  customCapacities: [80000, 80000, 80000, 80000, 71800]
});
console.assert(kemalTest.totalCapacity === 391800, 'Custom 1 Total Capacity');
console.assert(kemalTest.totalDeployed === 374413, 'Custom 1 Total Deployed');
console.assert(kemalTest.reserve.total === 0, 'Custom 1 Reserve 0');
console.assert(kemalTest.marches[4].total === 71800, 'Custom 1 March 5 at Cap');
for (let i = 0; i < 4; i++) {
  console.assert(kemalTest.marches[i].total === 75653 || kemalTest.marches[i].total === 75654, `Custom 1 March ${i+1} Size`);
}
console.assert(kemalTest.marches.reduce((s, m) => s + m.archers, 0) === 125112, 'Custom 1 Archer Sum');
console.assert(kemalTest.marches.reduce((s, m) => s + m.infantry, 0) === 124650, 'Custom 1 Inf Sum');
console.assert(kemalTest.marches.reduce((s, m) => s + m.cavalry, 0) === 124651, 'Custom 1 Cav Sum');
console.log("Custom 1 PASSED (Exact 75,653 / 75,653 / 75,653 / 75,654 / 71,800 achieved with 0 reserve!)");

// Custom Capacity Test 2: Future 6-March Scenario (4x80K + 2x75K)
const cust2 = optimizeMarches({
  infantry: 150000,
  cavalry: 150000,
  archers: 200000,
  customCapacities: [80000, 80000, 80000, 80000, 75000, 75000]
});
console.assert(cust2.totalCapacity === 470000, 'Custom 2 Capacity');
console.assert(cust2.totalDeployed === 470000, 'Custom 2 Deployed');
console.assert(cust2.reserve.total === 30000, 'Custom 2 Reserve');
console.assert(cust2.marches[4].total === 75000, 'Custom 2 March 5 Size');
console.assert(cust2.marches[5].total === 75000, 'Custom 2 March 6 Size');
console.assert(cust2.marches.slice(0, 4).every(m => m.total === 80000), 'Custom 2 Marches 1..4 Size');
console.log("Custom 2 PASSED");

// Cav Priority Test 1: Kemal Scenario with CAVALRY_PRIORITY
const cp1 = optimizeMarches({
  infantry: 124650,
  cavalry: 124651,
  archers: 125112,
  customCapacities: [80000, 80000, 80000, 80000, 71800],
  nonArcherStrategy: 'CAVALRY_PRIORITY'
});
console.assert(cp1.totalDeployed === 374413, 'CP1 Deployed');
console.assert(cp1.reserve.total === 0, 'CP1 Reserve 0');
console.assert(cp1.marches.reduce((s, m) => s + m.infantry, 0) === 124650, 'CP1 Inf Sum');
console.assert(cp1.marches.reduce((s, m) => s + m.cavalry, 0) === 124651, 'CP1 Cav Sum');
console.assert(cp1.marches.reduce((s, m) => s + m.archers, 0) === 125112, 'CP1 Arc Sum');
console.log("Cav Priority 1 PASSED (Zero reserves deployed completely)");

// Cav Priority Test 2: User Reported Scenario (300k Inf / 300k Cav / 350k Arc with 4x80k + 1x71.8k)
const cp2 = optimizeMarches({
  infantry: 300000,
  cavalry: 300000,
  archers: 350000,
  customCapacities: [80000, 80000, 80000, 80000, 71800],
  nonArcherStrategy: 'CAVALRY_PRIORITY'
});
console.assert(cp2.totalCapacity === 391800, 'CP2 Cap');
console.assert(cp2.totalDeployed === 391800, 'CP2 Deployed');
console.assert(cp2.marches.reduce((s, m) => s + m.archers, 0) === 350000, 'CP2 Arc');
console.assert(cp2.marches.reduce((s, m) => s + m.cavalry, 0) === 41800, 'CP2 Cav');
console.assert(cp2.marches.reduce((s, m) => s + m.infantry, 0) === 0, 'CP2 Inf');
console.assert(cp2.reserve.infantry === 300000, 'CP2 Inf Reserve 300k');
console.assert(cp2.reserve.cavalry === 258200, 'CP2 Cav Reserve 258.2k');
console.assert(cp2.reserve.archers === 0, 'CP2 Arc Reserve 0');
for (let i = 0; i < 4; i++) {
  console.assert(cp2.marches[i].archers === 70000, 'CP2 March Arc');
  console.assert(cp2.marches[i].cavalry === 10000, 'CP2 March Cav');
  console.assert(cp2.marches[i].infantry === 0, 'CP2 March Inf');
  console.assert(cp2.marches[i].total === 80000, 'CP2 March Total');
}
console.assert(cp2.marches[4].archers === 70000, 'CP2 March 5 Arc');
console.assert(cp2.marches[4].cavalry === 1800, 'CP2 March 5 Cav');
console.assert(cp2.marches[4].infantry === 0, 'CP2 March 5 Inf');
console.assert(cp2.marches[4].total === 71800, 'CP2 March 5 Total');
console.log("Cav Priority 2 PASSED (Pure priority fills 100% non-archer capacity with Cavalry!)");

// Cav Priority Test 3: Token 1 Infantry per march (ONE_PER_MARCH)
const cp3 = optimizeMarches({
  infantry: 300000,
  cavalry: 300000,
  archers: 350000,
  customCapacities: [80000, 80000, 80000, 80000, 71800],
  nonArcherStrategy: 'CAVALRY_PRIORITY',
  minInfantryMode: 'ONE_PER_MARCH'
});
console.assert(cp3.marches.reduce((s, m) => s + m.archers, 0) === 350000, 'CP3 Arc');
console.assert(cp3.marches.reduce((s, m) => s + m.cavalry, 0) === 41795, 'CP3 Cav');
console.assert(cp3.marches.reduce((s, m) => s + m.infantry, 0) === 5, 'CP3 Inf');
for (let i = 0; i < 4; i++) {
  console.assert(cp3.marches[i].archers === 70000, 'CP3 March Arc');
  console.assert(cp3.marches[i].cavalry === 9999, 'CP3 March Cav');
  console.assert(cp3.marches[i].infantry === 1, 'CP3 March Inf');
}
console.assert(cp3.marches[4].archers === 70000, 'CP3 March 5 Arc');
console.assert(cp3.marches[4].cavalry === 1799, 'CP3 March 5 Cav');
console.assert(cp3.marches[4].infantry === 1, 'CP3 March 5 Inf');
console.log("Cav Priority 3 PASSED (Each march gets exactly 1 token infantry for hero buffs!)");

// Cav Priority Test 4: Scarce Cavalry (300k Inf / 50k Cav / 200k Arc)
const cp4 = optimizeMarches({
  infantry: 300000,
  cavalry: 50000,
  archers: 200000,
  marchCount: 5,
  maxTroopsPerMarch: 80000,
  nonArcherStrategy: 'CAVALRY_PRIORITY'
});
console.assert(cp4.totalDeployed === 400000, 'CP4 Deployed');
console.assert(cp4.marches.reduce((s, m) => s + m.archers, 0) === 200000, 'CP4 Arc');
console.assert(cp4.marches.reduce((s, m) => s + m.cavalry, 0) === 50000, 'CP4 Cav');
console.assert(cp4.marches.reduce((s, m) => s + m.infantry, 0) === 150000, 'CP4 Inf');
console.assert(cp4.reserve.cavalry === 0, 'CP4 Cav Reserve 0');
console.assert(cp4.reserve.infantry === 150000, 'CP4 Inf Reserve 150k');
console.log("Cav Priority 4 PASSED");

// Cav Priority Test 5: Symmetric 200k/200k/200k (5x80k) with Pure Cavalry Priority
const cp5 = optimizeMarches({
  infantry: 200000,
  cavalry: 200000,
  archers: 200000,
  marchCount: 5,
  maxTroopsPerMarch: 80000,
  nonArcherStrategy: 'CAVALRY_PRIORITY'
});
console.assert(cp5.marches.reduce((s, m) => s + m.cavalry, 0) === 200000, 'CP5 Cav');
console.assert(cp5.marches.reduce((s, m) => s + m.infantry, 0) === 0, 'CP5 Inf');
console.assert(cp5.reserve.infantry === 200000, 'CP5 Inf Reserve');
console.assert(cp5.reserve.cavalry === 0, 'CP5 Cav Reserve');
console.log("Cav Priority 5 PASSED");

// 6-March Real Scenario Test (Kemal 4x80K + 2x71.8K VIP Setup)
console.log("Running Kemal Real 6-March Scenario (4x80K + 2x71.8K)...");
const m6Test = optimizeMarches({
  infantry: 155000,
  cavalry: 155000,
  archers: 155000,
  customCapacities: [80000, 80000, 80000, 80000, 71800, 71800]
});
console.assert(m6Test.totalCapacity === 463600, '6M Total Capacity must be 463,600');
console.assert(m6Test.totalDeployed === 463600, '6M Total Deployed must be 463,600');
console.assert(m6Test.reserve.total === 1400, '6M Total Reserve must be 1,400');
for (let i = 0; i < 4; i++) {
  console.assert(m6Test.marches[i].total === 80000, `March ${i+1} must be exactly 80,000`);
}
console.assert(m6Test.marches[4].total === 71800, 'March 5 must be exactly 71,800 (100% full)');
console.assert(m6Test.marches[5].total === 71800, 'March 6 must be exactly 71,800 (100% full)');
console.assert(m6Test.marches.reduce((s, m) => s + m.archers, 0) === 155000, 'All 155k archers must be deployed');
console.assert(m6Test.validation.valid, '6M Validation failed: ' + m6Test.validation.errors.join(', '));
console.log("Kemal Real 6-March Scenario PASSED (All 6 marches 100.0% filled with zero deficit!)");

// Kemal Rally Leader Scenario Test (143K Leader march deducted from total pool + 6 Marches)
console.log("Running Kemal Rally Leader Scenario (143K Leader @ 10/10/80 deducted from 170k/170k/270k)...");
const leaderInf = 14300;
const leaderCav = 14300;
const leaderArc = 114400;
const remInf = 170000 - leaderInf;
const remCav = 170000 - leaderCav;
const remArc = 270000 - leaderArc;
const leaderTest = optimizeMarches({
  infantry: remInf,
  cavalry: remCav,
  archers: remArc,
  customCapacities: [80000, 80000, 80000, 80000, 71800, 71800]
});
console.assert(leaderTest.totalCapacity === 463600, 'Leader test capacity must be 463,600');
console.assert(leaderTest.totalDeployed === 463600, 'Leader test deployed must be 463,600');
console.assert(leaderTest.reserve.total === 3400, 'Leader test reserve must be 3,400');
for (let i = 0; i < 4; i++) {
  console.assert(leaderTest.marches[i].total === 80000, `March ${i+1} must be 80,000`);
}
console.assert(leaderTest.marches[4].total === 71800, 'March 5 must be 71,800');
console.assert(leaderTest.marches[5].total === 71800, 'March 6 must be 71,800');
console.assert(leaderTest.marches.reduce((s, m) => s + m.archers, 0) === 155600, 'All remaining 155.6k archers deployed');
console.assert(143000 + leaderTest.totalDeployed + leaderTest.reserve.total === 610000, 'Total army invariant preserved');
console.assert(leaderTest.validation.valid, 'Leader test validation failed: ' + leaderTest.validation.errors.join(', '));
console.log("Kemal Rally Leader Scenario PASSED (Zero leak: 143K Leader + 463.6K in 6 marches + 3.4K reserve = 610K exact!)");

// Variable Leader Capacity Test (131,520 @ 10/10/80 = 13,152 / 13,152 / 105,216)
console.log("Running Kemal Variable Rally Leader Scenario (131,520 Leader @ 10/10/80 deducted from 170k/170k/270k)...");
const vCap = 131520;
const vInf = Math.round(vCap * 0.10);
const vCav = Math.round(vCap * 0.10);
const vArc = vCap - (vInf + vCav);
console.assert(vInf === 13152 && vCav === 13152 && vArc === 105216, 'Leader 10/10/80 calculation correct');
const vTest = optimizeMarches({
  infantry: 170000 - vInf,
  cavalry: 170000 - vCav,
  archers: 270000 - vArc,
  marchCount: 6,
  customCapacities: [80000, 80000, 80000, 80000, 71800, 71800]
});
console.assert(vTest.totalDeployed === 463600, 'All 6 marches deployed to capacity');
console.assert(vCap + vTest.totalDeployed + vTest.reserve.total === 610000, 'Total army invariant preserved with variable capacity');
console.assert(vTest.validation.valid, 'Variable leader test validation passed');
console.log("Kemal Variable Rally Leader Scenario PASSED (Zero leak: 131.52K Leader + 463.6K in 6 marches = exact total army preserved!)");

// S4 Tests: NONE bug fix, TOTAL_PERCENT 2% (all Cavalry used), 2/8/90 & 1/9/90, 90% Archer cap
const s4BugFix = optimizeMarches({
  infantry: 200000,
  cavalry: 200000,
  archers: 200000,
  marchCount: 5,
  maxTroopsPerMarch: 80000,
  nonArcherStrategy: 'CAVALRY_PRIORITY',
  minInfantryMode: 'NONE',
  minInfantryPct: 10
});
console.assert(s4BugFix.marches.reduce((s, m) => s + m.infantry, 0) === 0, 'S4 NONE mode must ignore minInfantryPct');
console.assert(s4BugFix.marches.reduce((s, m) => s + m.cavalry, 0) === 200000, 'S4 NONE mode Cav must be 200k');

const s4AbundantCav = optimizeMarches({
  infantry: 200000,
  cavalry: 350000,
  archers: 200000,
  customCapacities: [80000, 80000, 80000, 80000, 71800, 71800],
  nonArcherStrategy: 'CAVALRY_PRIORITY',
  minInfantryMode: 'TOTAL_PERCENT',
  minInfantryPct: 2
});
console.assert(s4AbundantCav.marches.reduce((s, m) => s + m.infantry, 0) === 9272, 'S4 2% Inf must be 9,272');
console.assert(s4AbundantCav.marches.reduce((s, m) => s + m.cavalry, 0) === 254328, 'S4 remaining Cav must be 254,328');
console.assert(s4AbundantCav.marches.reduce((s, m) => s + m.archers, 0) === 200000, 'S4 Arc must be 200,000');

const s4AllCavUsed = optimizeMarches({
  infantry: 200000,
  cavalry: 180000,
  archers: 200000,
  customCapacities: [80000, 80000, 80000, 80000, 71800, 71800],
  nonArcherStrategy: 'CAVALRY_PRIORITY',
  minInfantryMode: 'TOTAL_PERCENT',
  minInfantryPct: 2
});
console.assert(s4AllCavUsed.marches.reduce((s, m) => s + m.cavalry, 0) === 180000, 'S4 must deploy 100% of Cavalry');
console.assert(s4AllCavUsed.reserve.cavalry === 0, 'S4 Cav reserve must be 0');
console.assert(s4AllCavUsed.totalDeployed === 463600, 'S4 marches must stay 100% full');

const s4Cap2890 = optimizeMarches({
  infantry: 200000,
  cavalry: 200000,
  archers: 450000,
  marchCount: 5,
  maxTroopsPerMarch: 80000,
  nonArcherStrategy: 'CAVALRY_PRIORITY',
  minInfantryMode: 'TOTAL_PERCENT',
  minInfantryPct: 2,
  maxArcherPct: 90
});
console.assert(s4Cap2890.marches.every(m => m.infantry === 1600 && m.cavalry === 6400 && m.archers === 72000), 'S4 2/8/90 exact');
console.assert(s4Cap2890.reserve.archers === 90000, 'S4 90% cap reserve archers');

const s4Cap1990 = optimizeMarches({
  infantry: 200000,
  cavalry: 200000,
  archers: 360000,
  marchCount: 5,
  maxTroopsPerMarch: 80000,
  nonArcherStrategy: 'CAVALRY_PRIORITY',
  minInfantryMode: 'TOTAL_PERCENT',
  minInfantryPct: 1
});
console.assert(s4Cap1990.marches.every(m => m.infantry === 800 && m.cavalry === 7200 && m.archers === 72000), 'S4 1/9/90 exact');

const s4NoEmptyGuard = optimizeMarches({
  infantry: 5000,
  cavalry: 5000,
  archers: 400000,
  marchCount: 5,
  maxTroopsPerMarch: 80000,
  nonArcherStrategy: 'CAVALRY_PRIORITY',
  minInfantryMode: 'TOTAL_PERCENT',
  minInfantryPct: 2,
  maxArcherPct: 90
});
console.assert(s4NoEmptyGuard.totalDeployed === 400000, 'S4 90% cap must never leave empty march slots');

const s4ClampHighArc = optimizeMarches({
  infantry: 200000,
  cavalry: 200000,
  archers: 396000,
  marchCount: 5,
  maxTroopsPerMarch: 80000,
  nonArcherStrategy: 'CAVALRY_PRIORITY',
  minInfantryMode: 'TOTAL_PERCENT',
  minInfantryPct: 2
});
console.assert(s4ClampHighArc.marches.reduce((s, m) => s + m.infantry, 0) === 2000, 'S4 high-arc clamp Inf');
console.assert(s4ClampHighArc.marches.reduce((s, m) => s + m.cavalry, 0) === 2000, 'S4 high-arc clamp Cav');

console.log("S4 Cavalry Priority (2/8/90, 1/9/90, TOTAL_PERCENT, NONE bugfix, 90% Archer Cap) tests PASSED!");

// Alliance Joiner Cap + Tier Assignment tests
const jCapTest = optimizeMarches({
  infantry: 200000,
  cavalry: 300000,
  archers: 250000,
  customCapacities: [80000, 80000, 80000, 80000, 71800, 71800],
  nonArcherStrategy: 'CAVALRY_PRIORITY',
  minInfantryMode: 'TOTAL_PERCENT',
  minInfantryPct: 2,
  allianceJoinerCap: 75000
});
console.assert(jCapTest.totalCapacity === 443600, 'Alliance cap 75k total capacity 443,600');
console.assert(jCapTest.marches.slice(0, 4).every(m => m.total === 75000), 'Marches 1..4 capped at 75,000');
console.assert(jCapTest.marches[4].total === 71800 && jCapTest.marches[5].total === 71800, 'Marches 5..6 stay at 71,800');

const tierRes = assignTiersToMarches({
  marches: jCapTest.marches,
  leaderMarch: { infantry: 2630, cavalry: 10522, archers: 118368 },
  highTierPool: { infantry: 5000, cavalry: 100000, archers: 150000 }
});
console.assert(tierRes.leaderTiers.high.archers === 118368, 'Leader gets high-tier archers first');
console.assert(
  tierRes.leaderTiers.high.archers + tierRes.marchTiers.reduce((s, t) => s + t.high.archers, 0) === 150000,
  'Exact conservation of high-tier archers'
);
console.log("Alliance Joiner Cap & High-Tier Assignment tests PASSED!");

// Margot 90K 5th March Scenario (4x80K + 90K + 71.8K = 481,800)
const margot6mTest = optimizeMarches({
  infantry: 200000,
  cavalry: 320000,
  archers: 280000,
  customCapacities: [80000, 80000, 80000, 80000, 90000, 71800],
  nonArcherStrategy: 'CAVALRY_PRIORITY',
  minInfantryMode: 'TOTAL_PERCENT',
  minInfantryPct: 2
});
console.assert(margot6mTest.totalCapacity === 481800, 'Margot 6m total capacity 481,800');
console.assert(margot6mTest.totalDeployed === 481800, 'Margot 6m full capacity deployed');
console.assert(margot6mTest.marches.slice(0, 4).every(m => m.total === 80000), 'Marches 1..4 at 80,000');
console.assert(margot6mTest.marches[4].total === 90000, 'March 5 (Margot) at 90,000');
console.assert(margot6mTest.marches[5].total === 71800, 'March 6 (No Hero) at 71,800');
console.assert(margot6mTest.marches.reduce((s, m) => s + m.archers, 0) === 280000, 'All 280,000 archers deployed');
console.assert(margot6mTest.validation.valid, 'Margot 6m validation passed');
console.log("Margot 90K 5th March (4x80K + 90K + 71.8K) test PASSED!");

console.log("\nALL REGRESSION, ADVERSARIAL, CUSTOM CAPACITY & CAVALRY PRIORITY TESTS PASSED SUCCESSFULLY IN NODE.JS!");
