import pandas as pd, sys, json
src=sys.argv[1]; out=sys.argv[2]
x=pd.ExcelFile(src)
key={'Daily Marketing':'activity_id','People':'person_id','Interest and Engagement':'interaction_id',
     'Registrations':'registration_id','Registration History':'history_id','Check-ins':'event_id','Campaigns':'campaign_id'}
T={}; log=[]
for s,k in key.items():
    d=x.parse(s); n=len(d)
    exact=d.duplicated().sum()
    d=d.drop_duplicates(subset=[k]); T[s]=d
    log.append(f'{s}: {n} rows, {exact} exact dupes, {n-len(d)} removed by {k}, {len(d)} kept')
T['Targets']=x.parse('Targets')
p=T['People']; ext=set(p[p.person_type=='external'].person_id)
camps=T['Campaigns'].set_index('campaign_id').campaign_name
dm=T['Daily Marketing']; log.append(f"negative spend rows: {(dm.marketing_spend_inr<0).sum()} sum {dm[dm.marketing_spend_inr<0].marketing_spend_inr.sum()}; ledger adjustments: {(dm.platform=='marketing ledger adjustment').sum()}")
reg=T['Registrations']; rh=T['Registration History'].sort_values(['effective_at','history_id'])
final=rh.groupby('registration_id').status.last().rename('final_status')
reg=reg.merge(final,left_on='registration_id',right_index=True,how='left')
reg['external']=reg.person_id.isin(ext)
ci=T['Check-ins']; ver=ci[(ci.result=='admitted')&(ci.verification=='verified')&(ci.person_id.isin(ext))]
visitors=set(ver.person_id)
reg['attended']=reg.person_id.isin(visitors)
ie=T['Interest and Engagement']
rows=[]
for cid,name in camps.items():
    r=reg[(reg.campaign_id==cid)&reg.external]
    d=dm[dm.campaign_id==cid]
    ppl=p[(p.first_campaign_id==cid)&(p.person_type=='external')]
    att=r.attended.sum(); spend=int(d.marketing_spend_inr.sum())
    rows.append(dict(campaign_id=cid,campaign=name,spend_inr=spend,impressions=int(d.impressions.sum()),clicks=int(d.clicks.sum()),
      lp_sessions=int(d.landing_page_sessions.sum()),identified_people=len(ppl),registrations=len(r),
      confirmed=int((r.final_status=='confirmed').sum()),cancelled=int((r.final_status=='cancelled').sum()),
      waitlisted=int((r.final_status=='waitlisted').sum()),attended=int(att),
      reg_rate=round(len(r)/max(len(ppl),1),3),show_rate=round(att/max(len(r),1),3),
      cost_per_reg=round(spend/max(len(r),1)),cost_per_attendee=round(spend/max(att,1)),
      opt_outs=int(((ie.campaign_id==cid)&(ie.event_type=='opted_out')).sum())))
B=pd.DataFrame(rows).sort_values('attended',ascending=False)
walk=len(visitors-set(reg.person_id))
tot=dict(spend_inr=int(dm.marketing_spend_inr.sum()),identified_external=len(ext),registrations_external=int(reg.external.sum()),
  confirmed=int(((reg.final_status=='confirmed')&reg.external).sum()),verified_unique_external_visitors=len(visitors),
  visitors_with_registration=len(visitors&set(reg.person_id)),visitors_without_registration=walk,
  non_external_admissions=int(ci[(ci.result=='admitted')&(ci.verification=='verified')&~ci.person_id.isin(ext)].person_id.nunique()),
  registered_confirmed_no_show=int(((reg.final_status=='confirmed')&reg.external&~reg.attended).sum()))
for s,d in T.items(): d.to_csv(f"{out}/{s.lower().replace(' ','_').replace('-','')}.csv",index=False)
B.to_csv(f'{out}/campaign_baseline.csv',index=False)
json.dump(dict(log=log,totals=tot,targets=T['Targets'].astype(str).to_dict('records')),open(f'{out}/baseline_summary.json','w'),indent=1)
print('\n'.join(log)); print(json.dumps(tot,indent=1)); pd.set_option('display.width',250); print(B.to_string(index=False))
