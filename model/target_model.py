"""Slide-1 target model. Evidence = cleaned CampusFest 2025 baseline (campaign_baseline.csv).
Every number not from the data is an ASSUMPTION and is named in ASSUMPTIONS."""
import csv, json, sys, os
here=os.path.dirname(os.path.abspath(__file__))
B={r['campaign']:r for r in csv.DictReader(open(os.path.join(here,'..','data','model','campaign_baseline.csv')))}
for r in B.values():
    for k in r:
        if k not in('campaign_id','campaign'): r[k]=float(r[k])
BUDGET=300000
ASSUMPTIONS={
 'budget_inr':BUDGET,
 'marginal_cost_multiplier':{'base':1.5,'stretch':1.2},   # each extra rupee is less productive than the 2025 average
 'no_show_recovery_rate':{'base':0.25,'stretch':0.40},    # share of 2025 confirmed no-shows recovered by reminders + deposit + waitlist release
 'no_show_program_cost_inr':20000,
 'early_start_uplift':{'base':0.0,'stretch':0.10},        # peer channels start ~3 weeks earlier (2025 started 25 Jan-15 Feb)
 'venue_capacity_unique_visitors':4000,                    # assumed 2-day unique capacity; replace with real venue figure
 'walk_ins':125,                                           # 2025 unattributed verified walk-ins, held flat
}
# spend plan (INR). 2025 actual spend in brackets in README.
PLAN={'College Partnerships':71000,'Student Referrals':44000,'Campus Ambassadors':67000,
      'Organic Search':22000,'Community Groups':16000,'Paid Social':40000,'Creator Partners':20000}
def run(case):
    m=ASSUMPTIONS['marginal_cost_multiplier'][case]; rows=[]
    for c,b in B.items():
        s0,a0,r0,p0=b['spend_inr'],b['attended'],b['registrations'],b['identified_people']
        s1=PLAN[c]; cpa=s0/a0; d=s1-s0
        if d>=0: a1=a0+d/(cpa*m)
        else: a1=a0+d/cpa          # cuts lose attendees at the average cost (conservative)
        if c in('College Partnerships','Student Referrals','Campus Ambassadors','Community Groups'):
            a1*=1+ASSUMPTIONS['early_start_uplift'][case]
        show=b['show_rate']; reg=a1/show; ppl=reg/b['reg_rate']
        rows.append(dict(campaign=c,spend_2025=s0,spend_plan=s1,attendees_2025=a0,attendees_plan=round(a1),
                         registrations_plan=round(reg),identified_plan=round(ppl),cost_per_attendee_plan=round(s1/a1)))
    noshow=575*ASSUMPTIONS['no_show_recovery_rate'][case]
    channel=sum(r['attendees_plan'] for r in rows)
    total=channel+noshow+ASSUMPTIONS['walk_ins']
    capped=min(total,ASSUMPTIONS['venue_capacity_unique_visitors'])
    spend=sum(PLAN.values())+ASSUMPTIONS['no_show_program_cost_inr']
    return dict(case=case,channels=rows,no_show_recovered=round(noshow),walk_ins=ASSUMPTIONS['walk_ins'],
                verified_visitors=round(capped),capacity_binding=total>capped,
                registrations=sum(r['registrations_plan'] for r in rows),identified=sum(r['identified_plan'] for r in rows),
                spend_inr=spend,cost_per_visitor=round(spend/capped),
                uplift_vs_2025=round(capped/2050-1,3))
out=dict(assumptions=ASSUMPTIONS,plan_spend=PLAN,baseline_2025=dict(verified_visitors=2050,registrations=2800,identified=3625,spend_inr=274000,cost_per_visitor=round(274000/2050)),
         base=run('base'),stretch=run('stretch'))
assert sum(PLAN.values())+ASSUMPTIONS['no_show_program_cost_inr']<=BUDGET
json.dump(out,open(os.path.join(here,'model_output.json'),'w'),indent=1)
for k in('base','stretch'):
    o=out[k]; print(k,o['verified_visitors'],'regs',o['registrations'],'ident',o['identified'],'spend',o['spend_inr'],'cpv',o['cost_per_visitor'],'uplift',o['uplift_vs_2025'])
    for r in o['channels']: print('  ',r)
