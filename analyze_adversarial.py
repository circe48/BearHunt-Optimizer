"""
Adversarial and deep analysis test script
"""
from test_optimizer import optimize_marches

def format_num(n):
    return f"{n:,}"

def run_case(name, inf, cav, arc, mc=5, max_t=80000, thresh=100/3):
    print(f"\n========================================================")
    print(f"CASE: {name}")
    print(f"Inputs: Inf={format_num(inf)}, Cav={format_num(cav)}, Arc={format_num(arc)} | Marches={mc} x {format_num(max_t)} | Thresh={thresh:.2f}%")
    res = optimize_marches(inf, cav, arc, mc, max_t, thresh)
    
    cap = res['totalCapacity']
    thresh_archers = res['metrics']['thresholdArchers']
    ref80 = res['metrics']['reference80Percent']
    
    print(f"Mode: {res['mode']} (Threshold at {format_num(round(thresh_archers))} archers, 80% at {format_num(ref80)})")
    print(f"Total Available: {format_num(res['totalAvailable'])} | Total Capacity: {format_num(cap)}")
    print(f"Total Deployed:  {format_num(res['totalDeployed'])} | In Reserve:     {format_num(res['reserve']['total'])}")
    print(f"Troops Deployed: Inf={format_num(sum(m['infantry'] for m in res['marches']))}, Cav={format_num(sum(m['cavalry'] for m in res['marches']))}, Arc={format_num(sum(m['archers'] for m in res['marches']))}")
    print(f"Troops Reserve:  Inf={format_num(res['reserve']['infantry'])}, Cav={format_num(res['reserve']['cavalry'])}, Arc={format_num(res['reserve']['archers'])}")
    print(f"Archer Metrics:  Cap Share={res['metrics']['archerCapacityShare']:.2f}% | Dep Share={res['metrics']['archerDeployedShare']:.2f}% | Util={res['metrics']['archerUtilization']:.2f}%")
    
    print("Marches:")
    for m in res['marches']:
        inf_p = (m['infantry'] / m['total'] * 100) if m['total'] > 0 else 0
        cav_p = (m['cavalry'] / m['total'] * 100) if m['total'] > 0 else 0
        arc_p = (m['archers'] / m['total'] * 100) if m['total'] > 0 else 0
        print(f"  March {m['number']}: Inf {format_num(m['infantry'])} ({inf_p:.1f}%), Cav {format_num(m['cavalry'])} ({cav_p:.1f}%), Arc {format_num(m['archers'])} ({arc_p:.1f}%) = Total {format_num(m['total'])}")
        
    return res

if __name__ == "__main__":
    # Case 1: 1,000,000 Inf / 1,000 Cav / 150,000 Arc
    run_case("1. Highly Imbalanced: 1M Inf / 1K Cav / 150K Arc", 1000000, 1000, 150000)

    # Case 2: 1,000 Inf / 1,000,000 Cav / 150,000 Arc
    run_case("2. Highly Imbalanced: 1K Inf / 1M Cav / 150K Arc", 1000, 1000000, 150000)

    # Case 3: 10 Inf / 10 Cav / 300,000 Arc
    run_case("3. Extreme Archer Dominated: 10 Inf / 10 Cav / 300K Arc", 10, 10, 300000)

    # Case 4: 300,000 Inf / 300,000 Cav / 300,000 Arc
    run_case("4. Large Symmetrical: 300K Inf / 300K Cav / 300K Arc", 300000, 300000, 300000)

    # Case 5A: Just below 33.3333% threshold (400k capacity -> threshold is 133,333.33)
    # Arc = 133,333
    run_case("5A. Just Below 33.33% Threshold: 133,333 Arc (with 200k Inf, 200k Cav)", 200000, 200000, 133333)

    # Case 5B: Just above 33.3333% threshold
    # Arc = 133,334
    run_case("5B. Just Above 33.33% Threshold: 133,334 Arc (with 200k Inf, 200k Cav)", 200000, 200000, 133334)

    # Case 6A: Just below 80% reference (400k capacity -> 80% is 320,000)
    # Arc = 319,999
    run_case("6A. Just Below 80% Target: 319,999 Arc (with 100k Inf, 100k Cav)", 100000, 100000, 319999)

    # Case 6B: Exactly 80% target: 320,000 Arc
    run_case("6B. Exactly 80% Target: 320,000 Arc (with 100k Inf, 100k Cav)", 100000, 100000, 320000)

    # Case 6C: Just above 80% target: 320,001 Arc
    run_case("6C. Just Above 80% Target: 320,001 Arc (with 100k Inf, 100k Cav)", 100000, 100000, 320001)
    
    # Case 7: Total pool < capacity with imbalanced troops
    run_case("7. Under Capacity with Imbalanced Troops: 20K Inf / 5K Cav / 50K Arc", 20000, 5000, 50000)
