"""
Test script for Bear Hunt March Optimizer
"""

def solve_binary_matrix(row_sums, col_targets):
    """
    Solves 0-1 matrix with given row sums and column sums using Ryser's algorithm / greedy.
    row_sums: list of length R (e.g. 3)
    col_targets: list of length M
    """
    R = len(row_sums)
    M = len(col_targets)
    
    # Track remaining column capacity
    rem_col = list(col_targets)
    matrix = [[0] * M for _ in range(R)]
    
    # Process rows in order of largest row sum to smallest (or specified priority)
    row_indices = sorted(range(R), key=lambda r: row_sums[r], reverse=True)
    
    for r in row_indices:
        needed = row_sums[r]
        if needed == 0:
            continue
        
        # Sort available columns (where matrix[r][c] is 0 and rem_col[c] > 0) by rem_col[c] descending
        candidates = [c for c in range(M) if rem_col[c] > 0]
        candidates.sort(key=lambda c: rem_col[c], reverse=True)
        
        if len(candidates) < needed:
            raise ValueError(f"Cannot satisfy row {r}: needed {needed}, candidates {len(candidates)}")
        
        chosen = candidates[:needed]
        for c in chosen:
            matrix[r][c] = 1
            rem_col[c] -= 1
            
    # Verify column sums
    for c in range(M):
        actual_col = sum(matrix[r][c] for r in range(R))
        if actual_col != col_targets[c]:
            raise ValueError(f"Col {c} mismatch: got {actual_col}, expected {col_targets[c]}")
            
    return matrix


def compute_bounded_targets(total_to_distribute, bounds):
    M = len(bounds)
    target = min(total_to_distribute, sum(bounds))
    res = [0] * M
    remaining = target
    active = list(range(M))
    while active and remaining > 0:
        share = remaining / len(active)
        capped = [i for i in active if bounds[i] <= share]
        if capped:
            for i in capped:
                res[i] = bounds[i]
                remaining -= bounds[i]
            active = [i for i in active if bounds[i] > share]
        else:
            base = remaining // len(active)
            rem = remaining % len(active)
            for k, i in enumerate(active):
                res[i] = base + (1 if k < rem else 0)
            remaining = 0
            break
    return res


def optimize_marches(infantry, cavalry, archers, march_count=5, max_troops_per_march=80000, archer_threshold_pct=100/3, custom_capacities=None, non_archer_strategy="BALANCED", min_infantry_mode="NONE", min_infantry_pct=0):
    if custom_capacities is not None and len(custom_capacities) > 0:
        capacities = [max(1, int(c)) for c in custom_capacities]
        M = len(capacities)
        is_uniform = len(set(capacities)) <= 1
    else:
        M = max(1, int(march_count))
        capacities = [max(1, int(max_troops_per_march))] * M
        is_uniform = True

    total_capacity = sum(capacities)
    total_available = infantry + cavalry + archers
    
    threshold_archers = total_capacity * (archer_threshold_pct / 100.0)
    
    mode = "BALANCED" if archers <= threshold_archers else "ARCHER_PRIORITY"
    
    # Primary Objective: Maximize usable archer count
    deployed_archers = min(archers, total_capacity)
    reserve_archers = archers - deployed_archers
    
    # Secondary Objective: Use as many total troops as march capacity permits
    total_deployed = min(total_available, total_capacity)
    needed_non_archers = total_deployed - deployed_archers
    
    # Quaternary Objective: Fill remaining capacity based on non-archer strategy
    available_non_archers = infantry + cavalry
    if available_non_archers == 0 or needed_non_archers == 0:
        deployed_infantry = 0
        deployed_cavalry = 0
    else:
        if non_archer_strategy == "CAVALRY_PRIORITY":
            # Süvari Öncelikli (Piyadeleri Yedeğe Bırak)
            if min_infantry_mode == "ONE_PER_MARCH":
                guaranteed_inf = min(infantry, min(needed_non_archers, M))
            elif min_infantry_mode == "PERCENT" or (min_infantry_pct is not None and float(min_infantry_pct) > 0):
                pct = max(0.0, min(50.0, float(min_infantry_pct)))
                max_allowed_inf = needed_non_archers // 2
                target_inf = round(needed_non_archers * (pct / 100.0))
                guaranteed_inf = min(infantry, min(max_allowed_inf, target_inf))
            else:
                # "NONE" or default: Pure cavalry priority
                guaranteed_inf = 0

            rem_for_cav = needed_non_archers - guaranteed_inf
            deployed_cavalry = min(cavalry, rem_for_cav)
            deployed_infantry = needed_non_archers - deployed_cavalry
        else:
            # 50/50 Balanced Strategy
            # Ideal 50% target for infantry (break odd remainder to larger available pool)
            if needed_non_archers % 2 == 1:
                ideal_inf = (needed_non_archers + 1) // 2 if infantry >= cavalry else needed_non_archers // 2
            else:
                ideal_inf = needed_non_archers // 2

            min_inf = max(0, needed_non_archers - cavalry)
            max_inf = min(infantry, needed_non_archers)
            deployed_infantry = max(min_inf, min(max_inf, ideal_inf))
            deployed_cavalry = needed_non_archers - deployed_infantry
        
    reserve_infantry = infantry - deployed_infantry
    reserve_cavalry = cavalry - deployed_cavalry
    total_reserve = reserve_infantry + reserve_cavalry + reserve_archers
    
    marches = []

    if is_uniform:
        # Apportionment across uniform marches
        march_cap = capacities[0]
        deployed_types = [deployed_infantry, deployed_cavalry, deployed_archers]
        base_types = [d // M for d in deployed_types]
        rem_types = [d % M for d in deployed_types]
        
        base_march_total = total_deployed // M
        rem_march_total = total_deployed % M
        
        base_sum = sum(base_types)
        K = base_march_total - base_sum
        
        col_targets = []
        for i in range(M):
            if i < rem_march_total:
                col_targets.append(K + 1)
            else:
                col_targets.append(K)
                
        matrix = solve_binary_matrix(rem_types, col_targets)
        
        for i in range(M):
            m_inf = base_types[0] + matrix[0][i]
            m_cav = base_types[1] + matrix[1][i]
            m_arc = base_types[2] + matrix[2][i]
            m_total = m_inf + m_cav + m_arc
            marches.append({
                "number": i + 1,
                "infantry": m_inf,
                "cavalry": m_cav,
                "archers": m_arc,
                "total": m_total,
                "capacity": march_cap
            })
    else:
        # Apportionment across custom/non-uniform marches
        march_targets = compute_bounded_targets(total_deployed, capacities)
        archers_per_march = compute_bounded_targets(deployed_archers, march_targets)
        non_archer_targets = [march_targets[i] - archers_per_march[i] for i in range(M)]
        
        total_non_archers = deployed_infantry + deployed_cavalry
        infantry_per_march = [0] * M
        cavalry_per_march = [0] * M
        if total_non_archers > 0:
            exact_inf = [(non_archer_targets[i] * deployed_infantry) / total_non_archers for i in range(M)]
            base_inf = [int(e) for e in exact_inf]
            rem_inf = sorted([(exact_inf[i] - base_inf[i], i) for i in range(M)], key=lambda x: (-x[0], x[1]))
            deficit = deployed_infantry - sum(base_inf)
            for k in range(deficit):
                base_inf[rem_inf[k][1]] += 1
            for i in range(M):
                infantry_per_march[i] = base_inf[i]
                cavalry_per_march[i] = non_archer_targets[i] - base_inf[i]
                
        for i in range(M):
            marches.append({
                "number": i + 1,
                "infantry": infantry_per_march[i],
                "cavalry": cavalry_per_march[i],
                "archers": archers_per_march[i],
                "total": march_targets[i],
                "capacity": capacities[i]
            })
        
    # Metrics
    archer_cap_share = (deployed_archers / total_capacity * 100) if total_capacity > 0 else 0
    archer_dep_share = (deployed_archers / total_deployed * 100) if total_deployed > 0 else 0
    archer_utilization = (deployed_archers / archers * 100) if archers > 0 else 100
    ref_80_archers = round(total_capacity * 0.8)
    
    res = {
        "mode": mode,
        "totalCapacity": total_capacity,
        "totalAvailable": total_available,
        "totalDeployed": total_deployed,
        "reserve": {
            "infantry": reserve_infantry,
            "cavalry": reserve_cavalry,
            "archers": reserve_archers,
            "total": total_reserve
        },
        "marches": marches,
        "metrics": {
            "archerCapacityShare": archer_cap_share,
            "archerDeployedShare": archer_dep_share,
            "archerUtilization": archer_utilization,
            "thresholdArchers": threshold_archers,
            "reference80Percent": ref_80_archers
        }
    }
    
    # Internal Validation
    sum_inf = sum(m["infantry"] for m in marches)
    sum_cav = sum(m["cavalry"] for m in marches)
    sum_arc = sum(m["archers"] for m in marches)
    
    assert sum_inf == deployed_infantry, f"Inf sum mismatch: {sum_inf} != {deployed_infantry}"
    assert sum_cav == deployed_cavalry, f"Cav sum mismatch: {sum_cav} != {deployed_cavalry}"
    assert sum_arc == deployed_archers, f"Arc sum mismatch: {sum_arc} != {deployed_archers}"
    
    totals = [m["total"] for m in marches]
    for i in range(M):
        assert marches[i]["total"] <= capacities[i], f"March {i+1} exceeds capacity: {marches[i]['total']} > {capacities[i]}"
        
    if is_uniform:
        assert max(totals) - min(totals) <= 1, f"March size variance > 1: {totals}"
    else:
        unconstrained = [totals[i] for i in range(M) if totals[i] < capacities[i]]
        if unconstrained:
            assert max(unconstrained) - min(unconstrained) <= 1, f"Unconstrained march size variance > 1: {unconstrained}"
    
    return res

if __name__ == "__main__":
    print("--- Running Full Regression Test Suite ---")
    
    # Test A: User Example
    print("Test A: User Example")
    tA = optimize_marches(104249, 103627, 107603, 5, 80000)
    assert tA["mode"] == "BALANCED"
    assert tA["totalDeployed"] == 315479
    assert tA["reserve"]["total"] == 0
    print("Test A PASSED")
    
    # Test B: 150K Archer
    print("Test B: 150K Archer")
    tB = optimize_marches(150000, 150000, 150000, 5, 80000)
    assert tB["mode"] == "ARCHER_PRIORITY"
    assert tB["totalDeployed"] == 400000
    assert sum(m["archers"] for m in tB["marches"]) == 150000
    assert all(m["archers"] == 30000 for m in tB["marches"])
    assert all(m["infantry"] == 25000 for m in tB["marches"])
    assert all(m["cavalry"] == 25000 for m in tB["marches"])
    assert tB["reserve"]["archers"] == 0
    assert tB["reserve"]["total"] == 50000
    print("Test B PASSED")
    
    # Test C: 240K Archer
    print("Test C: 240K Archer")
    tC = optimize_marches(100000, 100000, 240000, 5, 80000)
    assert tC["mode"] == "ARCHER_PRIORITY"
    assert all(m["archers"] == 48000 for m in tC["marches"])
    assert all(m["infantry"] == 16000 for m in tC["marches"])
    assert all(m["cavalry"] == 16000 for m in tC["marches"])
    assert tC["reserve"]["archers"] == 0
    print("Test C PASSED")
    
    # Test D: 320K Archer (10/10/80)
    print("Test D: 320K Archer")
    tD = optimize_marches(50000, 50000, 320000, 5, 80000)
    assert tD["mode"] == "ARCHER_PRIORITY"
    assert all(m["archers"] == 64000 for m in tD["marches"])
    assert all(m["infantry"] == 8000 for m in tD["marches"])
    assert all(m["cavalry"] == 8000 for m in tD["marches"])
    print("Test D PASSED")
    
    # Test E: 400K capacity with 450K total troops
    print("Test E: Capacity Cap")
    tE = optimize_marches(150000, 150000, 150000, 5, 80000)
    assert tE["totalDeployed"] == 400000
    assert tE["reserve"]["total"] == 50000
    assert all(m["total"] == 80000 for m in tE["marches"])
    print("Test E PASSED")
    
    # Test F: 5 x 100K capacity (Dynamic 100K rule)
    print("Test F: 5 x 100K capacity")
    tF = optimize_marches(100000, 100000, 400000, 5, 100000)
    assert tF["totalCapacity"] == 500000
    assert tF["mode"] == "ARCHER_PRIORITY"
    assert all(m["archers"] == 80000 for m in tF["marches"])
    assert all(m["infantry"] == 10000 for m in tF["marches"])
    assert all(m["cavalry"] == 10000 for m in tF["marches"])
    assert all(m["total"] == 100000 for m in tF["marches"])
    print("Test F PASSED")
    
    # Test G: 4 marches x 80K
    print("Test G: 4 marches")
    tG = optimize_marches(80000, 80000, 160000, 4, 80000)
    assert tG["totalCapacity"] == 320000
    assert len(tG["marches"]) == 4
    assert all(m["total"] == 80000 for m in tG["marches"])
    print("Test G PASSED")
    
    # Test G2: 6 marches x 80K
    print("Test G2: 6 marches")
    tG2 = optimize_marches(150000, 150000, 240000, 6, 80000)
    assert tG2["totalCapacity"] == 480000
    assert len(tG2["marches"]) == 6
    assert all(m["total"] == 80000 for m in tG2["marches"])
    assert all(m["archers"] == 40000 for m in tG2["marches"])
    print("Test G2 PASSED")
    
    # Test H: 1 march x 80K
    print("Test H: 1 march")
    tH = optimize_marches(20000, 20000, 40000, 1, 80000)
    assert tH["totalCapacity"] == 80000
    assert len(tH["marches"]) == 1
    assert tH["marches"][0]["total"] == 80000
    print("Test H PASSED")
    
    # Test I: Zero troop types
    print("Test I: Zero troop types")
    tI1 = optimize_marches(0, 0, 0, 5, 80000)
    assert tI1["totalDeployed"] == 0
    assert all(m["total"] == 0 for m in tI1["marches"])
    tI2 = optimize_marches(0, 50000, 100000, 5, 80000)
    assert tI2["reserve"]["infantry"] == 0
    assert sum(m["infantry"] for m in tI2["marches"]) == 0
    print("Test I PASSED")
    
    # Test J: Archer count greater than total capacity
    print("Test J: Archers > capacity")
    tJ = optimize_marches(50000, 50000, 450000, 5, 80000)
    assert tJ["reserve"]["archers"] == 50000
    assert tJ["totalDeployed"] == 400000
    assert all(m["archers"] == 80000 for m in tJ["marches"])
    assert all(m["infantry"] == 0 for m in tJ["marches"])
    assert all(m["cavalry"] == 0 for m in tJ["marches"])
    print("Test J PASSED")
    
    # Test K: Total troops less than one full march
    print("Test K: Total troops < one march")
    tK = optimize_marches(5000, 5000, 5000, 5, 80000)
    assert tK["totalDeployed"] == 15000
    assert all(m["total"] == 3000 for m in tK["marches"])
    print("Test K PASSED")
    
    # Test L: Total troops between 1 and multiple march capacities
    print("Test L: Troops between 1 and multiple marches")
    tL = optimize_marches(30000, 30000, 40000, 5, 80000)
    assert tL["totalDeployed"] == 100000
    assert all(m["total"] == 20000 for m in tL["marches"])
    print("Test L PASSED")
    
    # Test M: Very large troop counts
    print("Test M: Very large troop counts")
    tM = optimize_marches(2000000, 2000000, 3000000, 5, 80000)
    assert tM["totalDeployed"] == 400000
    assert tM["reserve"]["total"] == 6600000
    assert all(m["total"] == 80000 for m in tM["marches"])
    print("Test M PASSED")
    
    # Stress test with 1000 random inputs
    print("--- Running Random Stress Test (1,000 cases) ---")
    import random
    random.seed(42)
    for trial in range(1000):
        inf = random.randint(0, 500000)
        cav = random.randint(0, 500000)
        arc = random.randint(0, 500000)
        m_count = random.randint(1, 8)
        cap = random.choice([50000, 75000, 80000, 100000, 125000, 150000])
        thresh = random.choice([25.0, 33.333333333333336, 40.0, 50.0])
        res = optimize_marches(inf, cav, arc, m_count, cap, thresh)
        
    print("1,000 random cases passed successfully with ZERO invariant violations!")

    # Targeted Adversarial Tests for New Non-Archer Rule
    print("--- Running Targeted Adversarial Tests for Non-Archer Rule ---")
    
    # Adv 1: 500k Inf / 250k Cav / 240k Arc (5 x 80k) -> 50/50 split of remaining 160k
    print("Adv 1: Both abundant non-archers (500k Inf / 250k Cav / 240k Arc)")
    adv1 = optimize_marches(500000, 250000, 240000, 5, 80000)
    assert adv1["totalDeployed"] == 400000
    assert sum(m["archers"] for m in adv1["marches"]) == 240000
    assert sum(m["infantry"] for m in adv1["marches"]) == 80000
    assert sum(m["cavalry"] for m in adv1["marches"]) == 80000
    assert all(m["archers"] == 48000 for m in adv1["marches"])
    assert all(m["infantry"] == 16000 for m in adv1["marches"])
    assert all(m["cavalry"] == 16000 for m in adv1["marches"])
    print("Adv 1 PASSED (Exact 20/20/60 formation achieved)")

    # Adv 2: 1M Inf / 1K Cav / 150k Arc (5 x 80k) -> Scarce Cav 100% deployed
    print("Adv 2: Scarce Cav (1M Inf / 1K Cav / 150k Arc)")
    adv2 = optimize_marches(1000000, 1000, 150000, 5, 80000)
    assert adv2["totalDeployed"] == 400000
    assert sum(m["archers"] for m in adv2["marches"]) == 150000
    assert sum(m["cavalry"] for m in adv2["marches"]) == 1000  # ALL deployed!
    assert adv2["reserve"]["cavalry"] == 0                     # ZERO reserve!
    assert sum(m["infantry"] for m in adv2["marches"]) == 249000
    assert all(m["archers"] == 30000 for m in adv2["marches"])
    assert all(m["cavalry"] == 200 for m in adv2["marches"])
    assert all(m["infantry"] == 49800 for m in adv2["marches"])
    print("Adv 2 PASSED (Scarce Cav has 0 reserve)")

    # Adv 3: 1K Inf / 1M Cav / 150k Arc (5 x 80k) -> Scarce Inf 100% deployed
    print("Adv 3: Scarce Inf (1K Inf / 1M Cav / 150k Arc)")
    adv3 = optimize_marches(1000, 1000000, 150000, 5, 80000)
    assert adv3["totalDeployed"] == 400000
    assert sum(m["archers"] for m in adv3["marches"]) == 150000
    assert sum(m["infantry"] for m in adv3["marches"]) == 1000  # ALL deployed!
    assert adv3["reserve"]["infantry"] == 0                    # ZERO reserve!
    assert sum(m["cavalry"] for m in adv3["marches"]) == 249000
    assert all(m["archers"] == 30000 for m in adv3["marches"])
    assert all(m["infantry"] == 200 for m in adv3["marches"])
    assert all(m["cavalry"] == 49800 for m in adv3["marches"])
    print("Adv 3 PASSED (Scarce Inf has 0 reserve)")

    # Adv 4: 10 Inf / 10 Cav / 300k Arc (5 x 80k) -> Under capacity
    print("Adv 4: Minimal non-archers under capacity (10 Inf / 10 Cav / 300k Arc)")
    adv4 = optimize_marches(10, 10, 300000, 5, 80000)
    assert adv4["totalDeployed"] == 300020
    assert adv4["reserve"]["total"] == 0
    assert sum(m["infantry"] for m in adv4["marches"]) == 10
    assert sum(m["cavalry"] for m in adv4["marches"]) == 10
    assert sum(m["archers"] for m in adv4["marches"]) == 300000
    assert all(m["total"] == 60004 for m in adv4["marches"])
    print("Adv 4 PASSED")

    # Adv 5: 300k Inf / 300k Cav / 300k Arc (5 x 80k) -> 50/50 of remaining 100k
    print("Adv 5: Symmetric 300k each")
    adv5 = optimize_marches(300000, 300000, 300000, 5, 80000)
    assert adv5["totalDeployed"] == 400000
    assert sum(m["archers"] for m in adv5["marches"]) == 300000
    assert sum(m["infantry"] for m in adv5["marches"]) == 50000
    assert sum(m["cavalry"] for m in adv5["marches"]) == 50000
    assert all(m["archers"] == 60000 for m in adv5["marches"])
    assert all(m["infantry"] == 10000 for m in adv5["marches"])
    assert all(m["cavalry"] == 10000 for m in adv5["marches"])
    print("Adv 5 PASSED (12.5 / 12.5 / 75 formation)")

    # Adv 6: Boundary 33.3333% threshold continuity check
    print("Adv 6: Threshold boundary continuity")
    adv6a = optimize_marches(200000, 200000, 133333, 5, 80000)
    adv6b = optimize_marches(200000, 200000, 133334, 5, 80000)
    assert adv6a["totalDeployed"] == 400000 and adv6b["totalDeployed"] == 400000
    assert sum(m["archers"] for m in adv6a["marches"]) == 133333
    assert sum(m["archers"] for m in adv6b["marches"]) == 133334
    print("Adv 6 PASSED")

    # Adv 7: Boundary 80% reference target (10/10/80)
    print("Adv 7: 80% target boundary (10/10/80)")
    adv7a = optimize_marches(100000, 100000, 319999, 5, 80000)
    adv7b = optimize_marches(100000, 100000, 320000, 5, 80000)
    adv7c = optimize_marches(100000, 100000, 320001, 5, 80000)
    assert all(m["archers"] == 64000 for m in adv7b["marches"])
    assert all(m["infantry"] == 8000 for m in adv7b["marches"])
    assert all(m["cavalry"] == 8000 for m in adv7b["marches"])
    # Custom Capacity Test 1: Kemal's Real Scenario (4x80K + 1x71.8K No-Hero)
    print("Custom 1: Kemal Real Scenario (124,650 Inf / 124,651 Cav / 125,112 Arc with 4x80K + 1x71.8K)")
    kemal_test = optimize_marches(124650, 124651, 125112, custom_capacities=[80000, 80000, 80000, 80000, 71800])
    assert kemal_test["totalCapacity"] == 391800
    assert kemal_test["totalDeployed"] == 374413
    assert kemal_test["reserve"]["total"] == 0
    assert kemal_test["marches"][4]["total"] == 71800  # 5th march exactly at 71,800 cap!
    for i in range(4):
        assert kemal_test["marches"][i]["total"] in (75653, 75654)
    assert sum(m["archers"] for m in kemal_test["marches"]) == 125112
    assert sum(m["infantry"] for m in kemal_test["marches"]) == 124650
    assert sum(m["cavalry"] for m in kemal_test["marches"]) == 124651
    print("Custom 1 PASSED (Exact 75,653 / 75,653 / 75,653 / 75,654 / 71,800 achieved with 0 reserve!)")

    # Custom Capacity Test 2: Future 6-March Scenario (4x80K + 2x75K)
    print("Custom 2: Future 6-March Scenario (4x80K + 2x75K)")
    cust2 = optimize_marches(150000, 150000, 200000, custom_capacities=[80000, 80000, 80000, 80000, 75000, 75000])
    assert cust2["totalCapacity"] == 470000
    assert cust2["totalDeployed"] == 470000
    assert cust2["reserve"]["total"] == 30000
    assert cust2["marches"][4]["total"] == 75000
    assert cust2["marches"][5]["total"] == 75000
    assert all(cust2["marches"][i]["total"] == 80000 for i in range(4))
    print("Custom 2 PASSED")

    # Cav Priority Test 1: Kemal Scenario with CAVALRY_PRIORITY
    print("Cav Priority 1: Kemal Scenario with CAVALRY_PRIORITY")
    cp1 = optimize_marches(124650, 124651, 125112, custom_capacities=[80000, 80000, 80000, 80000, 71800], non_archer_strategy="CAVALRY_PRIORITY")
    assert cp1["totalDeployed"] == 374413
    assert cp1["reserve"]["total"] == 0
    assert sum(m["infantry"] for m in cp1["marches"]) == 124650
    assert sum(m["cavalry"] for m in cp1["marches"]) == 124651
    assert sum(m["archers"] for m in cp1["marches"]) == 125112
    print("Cav Priority 1 PASSED (Zero reserves deployed completely)")

    # Cav Priority Test 2: User Reported Scenario (300k Inf / 300k Cav / 350k Arc with 4x80k + 1x71.8k)
    print("Cav Priority 2: User Reported Scenario (300k/300k/350k) -> 0 Inf, 41.8k Cav deployed!")
    cp2 = optimize_marches(300000, 300000, 350000, custom_capacities=[80000, 80000, 80000, 80000, 71800], non_archer_strategy="CAVALRY_PRIORITY")
    assert cp2["totalCapacity"] == 391800
    assert cp2["totalDeployed"] == 391800
    assert sum(m["archers"] for m in cp2["marches"]) == 350000
    assert sum(m["cavalry"] for m in cp2["marches"]) == 41800
    assert sum(m["infantry"] for m in cp2["marches"]) == 0
    assert cp2["reserve"]["infantry"] == 300000  # 100% of Infantry reserved!
    assert cp2["reserve"]["cavalry"] == 258200
    assert cp2["reserve"]["archers"] == 0
    for i in range(4):
        assert cp2["marches"][i]["archers"] == 70000
        assert cp2["marches"][i]["cavalry"] == 10000
        assert cp2["marches"][i]["infantry"] == 0
        assert cp2["marches"][i]["total"] == 80000
    assert cp2["marches"][4]["archers"] == 70000
    assert cp2["marches"][4]["cavalry"] == 1800
    assert cp2["marches"][4]["infantry"] == 0
    assert cp2["marches"][4]["total"] == 71800
    print("Cav Priority 2 PASSED (Pure priority fills 100% non-archer capacity with Cavalry!)")

    # Cav Priority Test 3: Token 1 Infantry per march (ONE_PER_MARCH)
    print("Cav Priority 3: Token 1 Infantry per march (300k/300k/350k)")
    cp3 = optimize_marches(300000, 300000, 350000, custom_capacities=[80000, 80000, 80000, 80000, 71800], non_archer_strategy="CAVALRY_PRIORITY", min_infantry_mode="ONE_PER_MARCH")
    assert sum(m["archers"] for m in cp3["marches"]) == 350000
    assert sum(m["cavalry"] for m in cp3["marches"]) == 41795
    assert sum(m["infantry"] for m in cp3["marches"]) == 5
    for i in range(4):
        assert cp3["marches"][i]["archers"] == 70000
        assert cp3["marches"][i]["cavalry"] == 9999
        assert cp3["marches"][i]["infantry"] == 1
        assert cp3["marches"][i]["total"] == 80000
    assert cp3["marches"][4]["archers"] == 70000
    assert cp3["marches"][4]["cavalry"] == 1799
    assert cp3["marches"][4]["infantry"] == 1
    assert cp3["marches"][4]["total"] == 71800
    print("Cav Priority 3 PASSED (Each march gets exactly 1 token infantry for hero buffs!)")

    # Cav Priority Test 4: Scarce Cavalry (300k Inf / 50k Cav / 200k Arc)
    print("Cav Priority 4: Scarce Cavalry (300k Inf / 50k Cav / 200k Arc)")
    cp4 = optimize_marches(300000, 50000, 200000, 5, 80000, non_archer_strategy="CAVALRY_PRIORITY")
    assert cp4["totalDeployed"] == 400000
    assert sum(m["archers"] for m in cp4["marches"]) == 200000
    assert sum(m["cavalry"] for m in cp4["marches"]) == 50000  # All available cavalry deployed!
    assert sum(m["infantry"] for m in cp4["marches"]) == 150000 # Remaining non-archer filled by infantry
    assert cp4["reserve"]["cavalry"] == 0
    assert cp4["reserve"]["infantry"] == 150000
    print("Cav Priority 4 PASSED")

    # Cav Priority Test 5: Symmetric 200k/200k/200k (5x80k) with Pure Cavalry Priority
    print("Cav Priority 5: 200k/200k/200k -> 0 Inf, 200k Cav, 200k Arc")
    cp5 = optimize_marches(200000, 200000, 200000, 5, 80000, non_archer_strategy="CAVALRY_PRIORITY")
    assert sum(m["cavalry"] for m in cp5["marches"]) == 200000 # All 200k Cav deployed
    assert sum(m["infantry"] for m in cp5["marches"]) == 0      # 0 Inf deployed
    assert cp5["reserve"]["infantry"] == 200000                # All 200k Inf reserved
    assert cp5["reserve"]["cavalry"] == 0
    print("Cav Priority 5 PASSED")

    print("\nALL REGRESSION, ADVERSARIAL, CUSTOM CAPACITY & CAVALRY PRIORITY TESTS PASSED SUCCESSFULLY!")


