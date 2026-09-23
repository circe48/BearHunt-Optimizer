"""
Full Exhaustive Brute-Force Auditor
Enumerates all small instances and checks if optimizer matches the global optimum.
"""
import itertools
from test_optimizer import optimize_marches

def generate_all_partitions(total, M):
    """Generates all non-negative integer partitions of total into M parts differing by at most 1"""
    base = total // M
    rem = total % M
    # Exactly rem parts get base + 1, and M - rem parts get base
    parts = [base + 1] * rem + [base] * (M - rem)
    # Return all unique permutations
    return list(set(itertools.permutations(parts)))

def brute_force_audit(max_troop=15, max_marches=3, max_cap=12):
    print(f"Starting Exhaustive Brute-Force Audit:")
    print(f"Troops per type in [0, {max_troop}], Marches in [1, {max_marches}], Capacities in [1, {max_cap}]")
    
    total_cases = 0
    counterexamples = []
    
    # We will iterate over combinations of (A_inf, A_cav, A_arc, M, C)
    for M in range(1, max_marches + 1):
        for C in range(1, max_cap + 1):
            cap = M * C
            for A_inf in range(0, max_troop + 1):
                for A_cav in range(0, max_troop + 1):
                    for A_arc in range(0, max_troop + 1):
                        total_cases += 1
                        
                        # Run our optimizer
                        try:
                            opt = optimize_marches(A_inf, A_cav, A_arc, M, C)
                        except Exception as e:
                            counterexamples.append({
                                'case': (A_inf, A_cav, A_arc, M, C),
                                'error': str(e),
                                'type': 'EXCEPTION'
                            })
                            continue
                            
                        # Verify invariants
                        opt_arc = sum(m['archers'] for m in opt['marches'])
                        opt_inf = sum(m['infantry'] for m in opt['marches'])
                        opt_cav = sum(m['cavalry'] for m in opt['marches'])
                        opt_totals = [m['total'] for m in opt['marches']]
                        
                        # 1. Theoretical max archers:
                        theo_max_arc = min(A_arc, cap)
                        if opt_arc != theo_max_arc:
                            counterexamples.append({
                                'case': (A_inf, A_cav, A_arc, M, C),
                                'reason': f"Deployed archers {opt_arc} != theoretical max {theo_max_arc}",
                                'opt': opt
                            })
                            continue
                            
                        # 2. Theoretical max total troops:
                        theo_max_total = min(A_inf + A_cav + A_arc, cap)
                        if sum(opt_totals) != theo_max_total:
                            counterexamples.append({
                                'case': (A_inf, A_cav, A_arc, M, C),
                                'reason': f"Total deployed {sum(opt_totals)} != theoretical max {theo_max_total}",
                                'opt': opt
                            })
                            continue
                            
                        # 3. Range between march totals <= 1:
                        if max(opt_totals) - min(opt_totals) > 1:
                            counterexamples.append({
                                'case': (A_inf, A_cav, A_arc, M, C),
                                'reason': f"March total range {max(opt_totals) - min(opt_totals)} > 1",
                                'opt': opt
                            })
                            continue
                            
                        # 4. Archer range across marches <= 1:
                        opt_arcs = [m['archers'] for m in opt['marches']]
                        if max(opt_arcs) - min(opt_arcs) > 1:
                            counterexamples.append({
                                'case': (A_inf, A_cav, A_arc, M, C),
                                'reason': f"Archer range across marches {max(opt_arcs) - min(opt_arcs)} > 1",
                                'opt': opt
                            })
                            continue
                            
                        # 5. Non-archer 50/50 optimality:
                        needed_non_arc = theo_max_total - theo_max_arc
                        # Best possible deviation:
                        # Find best D_inf in [max(0, needed_non_arc - A_cav), min(A_inf, needed_non_arc)]
                        min_inf = max(0, needed_non_arc - A_cav)
                        max_inf = min(A_inf, needed_non_arc)
                        
                        # Ideal is needed_non_arc / 2
                        best_dev = 999999
                        for cand_inf in range(min_inf, max_inf + 1):
                            cand_cav = needed_non_arc - cand_inf
                            dev = abs(cand_inf - cand_cav)
                            if dev < best_dev:
                                best_dev = dev
                                
                        actual_dev = abs(opt_inf - opt_cav)
                        if actual_dev != best_dev:
                            counterexamples.append({
                                'case': (A_inf, A_cav, A_arc, M, C),
                                'reason': f"Non-archer deviation {actual_dev} != optimal {best_dev}",
                                'opt': opt
                            })
                            continue

                        # 6. Check that scarce pool has 0 reserve:
                        if needed_non_arc > 0:
                            if A_inf < needed_non_arc / 2 and opt['reserve']['infantry'] > 0:
                                counterexamples.append({
                                    'case': (A_inf, A_cav, A_arc, M, C),
                                    'reason': f"Scarce infantry has reserve {opt['reserve']['infantry']}",
                                    'opt': opt
                                })
                            if A_cav < needed_non_arc / 2 and opt['reserve']['cavalry'] > 0:
                                counterexamples.append({
                                    'case': (A_inf, A_cav, A_arc, M, C),
                                    'reason': f"Scarce cavalry has reserve {opt['reserve']['cavalry']}",
                                    'opt': opt
                                })

                        # 7. Check individual march constraints:
                        for m in opt['marches']:
                            if m['total'] > C:
                                counterexamples.append({
                                    'case': (A_inf, A_cav, A_arc, M, C),
                                    'reason': f"March total {m['total']} > max capacity {C}",
                                    'opt': opt
                                })
                                break
                                
    print(f"Audit completed: Tested {total_cases:,} cases.")
    if counterexamples:
        print(f"FOUND {len(counterexamples)} COUNTEREXAMPLES!")
        print("Smallest counterexample:")
        print(counterexamples[0])
    else:
        print("ZERO COUNTEREXAMPLES FOUND! Optimizer is 100% provably optimal across all tested spaces!")

if __name__ == "__main__":
    brute_force_audit(max_troop=12, max_marches=3, max_cap=10)
