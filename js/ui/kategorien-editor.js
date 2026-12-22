Kostentracker.module({
 id:'js/ui/kategorien-editor.js',
 dependencies:['amountChangeNeedsScope','askAmountScope','addRecurringChange','formatInputBetrag','parseBetrag','saveEditCategoryEditor','renderVersicherungen','saveEditVersicherung','renderSparenInvestieren','saveEditSparenInvestieren','renderEinnahmen','saveEditEinnahme','renderGeplanteAusgaben','saveEditGeplanteAusgabe','renderHaushalt','saveEditHaushalt','renderFreizeit','saveEditFreizeit','renderListe','saveEditReise','renderReiseBudget','renderLaender','renderHomeUebersicht','renderUebersicht','decorateReminderControls','reminderControlHtml','recurringChanges','recurringAmount','recurringDateValid','freshCostProposal','formatBetragText','formatDatum','parseISODate','isoAusDate','datumMitSicheremTag','heuteISO','getGehaltszeitraum','speichern','cancelEditCategoryEditor'],
 session:['state','aktuellesLand'],read:['Versicherungen','Sparen & Investieren','Einnahmen','Geplante Ausgaben','Haushalt','Freizeit','Reisen'],write:['Versicherungen','Sparen & Investieren','Einnahmen','Geplante Ausgaben','Haushalt','Freizeit','Reisen'],replace:false
},(context,d)=>{
 'use strict';
 const $=id=>document.getElementById(id),dialog=$('categoryEditDialog');
 // Reuse the category's existing detail form and save routine, including its
 // time, currency, planned-budget and recurrence validation. Move the live form
 // rather than copying HTML or introducing a second set of field IDs.
 const configs={
  versicherungen:{key:'Versicherungen',label:'Versicherungen',state:'editVersicherungId',render:'renderVersicherungen',save:'saveEditVersicherung',field:'editName-',reminder:'versicherungen'},
  'sparen-investieren':{key:'Sparen & Investieren',label:'Sparen & Investieren',state:'editSparenInvestierenId',render:'renderSparenInvestieren',save:'saveEditSparenInvestieren',field:'editSparenBetrag-',reminder:'sparen'},
  einnahmen:{key:'Einnahmen',label:'Einnahmen',state:'editEinnahmeId',render:'renderEinnahmen',save:'saveEditEinnahme',field:'editEinnahmenText-',reminder:'einnahmen'},
  'geplante-ausgaben':{key:'Geplante Ausgaben',label:'Geplante Ausgaben',state:'editGeplanteAusgabeId',render:'renderGeplanteAusgaben',save:'saveEditGeplanteAusgabe',field:'editGeplantText-',reminder:'geplant'},
  haushalt:{key:'Haushalt',label:'Haushalt',state:'editHaushaltId',render:'renderHaushalt',save:'saveEditHaushalt',field:'editBetrag-',reminder:'haushalt'},
  freizeit:{key:'Freizeit',label:'Freizeit',state:'editFreizeitId',render:'renderFreizeit',save:'saveEditFreizeit',field:'editFreizeitBetrag-',reminder:'freizeit'},
  reisen:{key:'Reisen',label:'Reisen',state:'editReiseId',render:'renderListe',save:'saveEditReise',field:'editBetrag-',reminder:'reisen'}
 };
 let active=null,mode='details',amountScope=null;
 // Betragsfeld und Änderungsliste der wiederkehrenden Einträge (siehe js/ui/betrag-schutz.js).
 const amountFields={versicherungen:['editBetrag-','editRecVers-'],'sparen-investieren':['editSparenBetrag-','editRecSavings-'],einnahmen:['editEinnahmenBetrag-','editRecIncome-'],'geplante-ausgaben':['editGeplantBetrag-','editRecPlanned-']};
 function scheduleAmountChange(kind,id,e,date){
  const [field,prefix]=amountFields[kind],input=$(field+id),amount=input.value,options=prefix+id;
  const rows=()=>[...$(options+'Changes').querySelectorAll('[data-recurring-row]')];
  let row=rows().find(node=>node.querySelector('input[type="date"]').value===date);
  if(!row){d.addRecurringChange(options);row=rows().at(-1);}
  row.querySelector('input[type="date"]').value=date;row.querySelector('input[type="text"]').value=amount;
  input.value=d.formatInputBetrag(e.betrag);
 }
 const navigation=$('categoryBottomNav');
 // Keep the document in normal flow so the fixed navigation retains its
 // viewport position. The editor and navigation intercept scroll gestures.
 const backgroundOwners=new Set();let background=null;
 function lockEditorBackground(owner){
  if(!backgroundOwners.size)background={x:window.scrollX||0,y:window.scrollY||0,restore:true};
  backgroundOwners.add(owner);
 }
 function unlockEditorBackground(owner,restoreScroll=true){
  if(!backgroundOwners.delete(owner)||!background)return;
  if(!restoreScroll)background.restore=false;
  if(backgroundOwners.size)return;
  const saved=background;background=null;
  const left=saved.restore?saved.x:0,top=saved.restore?saved.y:0;
  if(window.scrollX!==left||window.scrollY!==top)window.scrollTo({left,top,behavior:'instant'});
 }
 // Keep the existing navigation in the normal page so iOS uses one viewport
 // anchor. The editor occupies only the space above that navigation.
 const editorLayers=new Map();
 function openEditorLayer(editor,heading,cancel){
  const hiddenBackground=new Map(),previousFocus=document.activeElement;
  for(const node of document.body.children){
   if(node===editor||node===navigation||node.tagName==='SCRIPT')continue;
   hiddenBackground.set(node,!!node.inert);
   node.inert=true;
  }
  editorLayers.set(editor,{hiddenBackground,previousFocus,cancel});
  editor.setAttribute('open','');
  fitEditorAboveNavigation();
  heading.focus({preventScroll:true});
 }
 function closeEditorLayer(editor){
  const layer=editorLayers.get(editor);if(!layer)return;
  editor.removeAttribute('open');editorLayers.delete(editor);
  editor.style.removeProperty('--editor-nav-height');
  for(const [node,wasInert]of layer.hiddenBackground)node.inert=wasInert;
  if(layer.previousFocus?.isConnected)layer.previousFocus.focus({preventScroll:true});
 }
 function fitEditorAboveNavigation(){
  if(!editorLayers.size)return;
  const height=navigation?.getBoundingClientRect().height||0;
  for(const editor of editorLayers.keys())editor.style.setProperty('--editor-nav-height',height+'px');
 }
 if(navigation&&typeof ResizeObserver==='function')new ResizeObserver(fitEditorAboveNavigation).observe(navigation);
 window.addEventListener('resize',fitEditorAboveNavigation);
 window.visualViewport?.addEventListener('resize',fitEditorAboveNavigation);
 document.addEventListener('keydown',event=>{
  if(event.key!=='Escape'||event.defaultPrevented)return;
  for(const [editor,layer]of editorLayers){
   if(!editor.contains(event.target)&&!navigation?.contains(event.target))continue;
   event.preventDefault();layer.cancel();break;
  }
 });
 // Cancel gestures on the navigation and at the edges of the form, where
 // Safari could otherwise scroll the page or move its browser chrome.
 function keepEditorScrollInside(target,surface){
  function canScroll(node,deltaY){
   if(!surface?.contains(node)||!surface.classList.contains('editor-can-scroll'))return false;
   const remaining=surface.scrollHeight-surface.clientHeight-surface.scrollTop;
   return deltaY>0?remaining>1:deltaY<0&&surface.scrollTop>0;
  }
  target.addEventListener('wheel',event=>{
   if(backgroundOwners.size&&event.cancelable&&!event.ctrlKey&&!canScroll(event.target,event.deltaY))event.preventDefault();
  },{passive:false});
  let lastTouchY;
  target.addEventListener('touchstart',event=>{
   lastTouchY=event.touches.length===1?event.touches[0].clientY:undefined;
  },{passive:true});
  target.addEventListener('touchmove',event=>{
   if(event.touches.length!==1){lastTouchY=undefined;return;}
   const y=event.touches[0].clientY;
   const deltaY=lastTouchY===undefined?0:lastTouchY-y;
   lastTouchY=y;
   if(backgroundOwners.size&&event.cancelable&&!canScroll(event.target,deltaY))event.preventDefault();
  },{passive:false});
 }
 if(navigation)keepEditorScrollInside(navigation);
 function findEntry(kind,id){
  const cfg=configs[kind];if(!cfg)return null;const data=context.repository.view[cfg.key];
  const lists=Array.isArray(data)?[data]:Object.values(kind==='reisen'?data?.[context.session.aktuellesLand]||{}:data||{});
  for(const list of lists)if(Array.isArray(list)){const e=list.find(x=>String(x.id)===String(id));if(e)return e;}return null;
 }
 function recurring(kind,e){return kind==='versicherungen'||kind==='sparen-investieren'||['einnahmen','geplante-ausgaben'].includes(kind)&&['monatlich','jaehrlich'].includes(e.wiederholung);}
 function mountDetails(){
  const {kind,id,cfg}=active;$('categoryEditDetails').replaceChildren();
  context.session.state[cfg.state]=id;d[cfg.render]();
  const form=$(cfg.field+id)?.closest('.booking-edit-form');
  if(!form){context.session.state[cfg.state]=null;d[cfg.render]();return false;}
  d.decorateReminderControls(form);
  if(!form.querySelector('[data-reminder-key]')){const host=document.createElement('div');host.innerHTML=d.reminderControlHtml('edit:'+cfg.reminder+':'+id,findEntry(kind,id));form.appendChild(host);}
  for(const button of form.querySelectorAll('button[onclick]')){
   const code=button.getAttribute('onclick')||'';
   if(/(?:saveEdit|cancelEdit)\w*\(/.test(code))button.parentElement.classList.add('hidden');
  }
  for(const group of form.querySelectorAll('.recurring-options')){
   group.open=false;const title=group.querySelector('summary');if(title)title.textContent='Laufzeit & vorgemerkte Änderungen';
  }
  $('editCategoryReminderMark').value='';
  const days=form.querySelector('.reminder-days input');if(days)days.id='editCategoryReminderDays';
  form.querySelector('.reminder-control')?.addEventListener('click',event=>{if(event.target.closest('.reminder-toggle')){$('editCategoryReminderMark').value=String(Number($('editCategoryReminderMark').value||0)+1);$('editCategoryReminderMark').dispatchEvent(new Event('input',{bubbles:true}));}});
  $('categoryEditDetails').appendChild(form);
  // Remove the empty editing card from the underlying category page.
  context.session.state[cfg.state]=null;d[cfg.render]();
  return true;
 }
 function openCategoryEditor(kind,id){
  const cfg=configs[kind],e=findEntry(kind,id);if(!cfg||!e)return false;
  if(active)dismissCategoryEditor();active={kind,id:e.id,cfg};mode='details';
  $('categoryEditName').textContent=e.text||e.name||cfg.label;
  $('categoryEditSubtitle').textContent=kind==='sparen-investieren'?(e.typ==='sparen'?'Sparen · pro Gehaltsperiode':'Investieren · pro Gehaltsperiode'):cfg.label;
  $('categoryEditCurrent').textContent=d.formatBetragText(recurring(kind,e)?d.recurringAmount(e,kind==='sparen-investieren'?d.getGehaltszeitraum().start:d.heuteISO()):e.betrag);
  if(!mountDetails()){active=null;return false;}
  setCategoryEditMode('details',false);lockEditorBackground('category');
  openEditorLayer(dialog,$('categoryEditName'),d.cancelEditCategoryEditor);return true;
 }
 function dismissCategoryEditor(restoreScroll=true){
  if(!active)return;const cfg=active.cfg;active=null;context.session.state[cfg.state]=null;
  closeEditorLayer(dialog);unlockEditorBackground('category',restoreScroll);$('categoryEditDetails').replaceChildren();
 }
 function cancelEditCategoryEditor(){dismissCategoryEditor();}
 function finishCategoryEditor(kind,id){if(active&&active.kind===kind&&String(active.id)===String(id))dismissCategoryEditor();}
 function setCategoryEditMode(next,remount=true){
  if(!active)return;const e=findEntry(active.kind,active.id),repeat=recurring(active.kind,e);
  mode=repeat&&['price','end'].includes(next)?next:'details';
  if(remount&&!mountDetails())return dismissCategoryEditor();
  $('categoryEditTabs').classList.toggle('hidden',!repeat);
  for(const [value,name]of [['details','Details'],['price','Price'],['end','End']]){$('categoryEdit'+name+'Tab').setAttribute('aria-pressed',String(mode===value));$('categoryEdit'+name).classList.toggle('hidden',mode!==value);}
  $('categoryEditPreview').classList.toggle('hidden',mode==='details');
  $('editCategoryAmount').value='';$('editCategoryDate').value=e.datum>d.heuteISO()?e.datum:d.heuteISO();$('editCategoryEndDate').value=e.wiederholungEnde||'';
  $('categoryEditError').textContent='';$('categoryEditSave').textContent=mode==='price'?'Änderung vormerken':mode==='end'?'Enddatum speichern':'Speichern';refreshCategoryEditor();
 }
 // Dates use the entry's actual cadence. Savings are allocated per salary
 // period, so their end preview reports the period boundary, not a bank debit.
 function categoryEditorProposal(kind,e,which,raw,date){
  const anchor=kind==='geplante-ausgaben'?e.wiederholungStart||e.datum:e.datum;
  const p=d.freshCostProposal({...e,datum:anchor},which,raw,date);if(p.error||which!=='end')return p;
  if(kind==='sparen-investieren')return {...p,period:true};
  const step=kind==='versicherungen'?({'vierteljährlich':3,'halbjährlich':6,'jährlich':12}[e.intervall]||1):e.wiederholung==='jaehrlich'?12:1;
  const start=d.parseISODate(anchor),end=d.parseISODate(date);if(!start)return {error:'Bitte zuerst ein Startdatum eingeben.'};
  const months=(end.getFullYear()-start.getFullYear())*12+end.getMonth()-start.getMonth();let count=Math.floor(months/step);
  let last=d.datumMitSicheremTag(start.getFullYear(),start.getMonth()+count*step,start.getDate());
  if(last>end){count--;last=d.datumMitSicheremTag(start.getFullYear(),start.getMonth()+count*step,start.getDate());}
  const next=d.datumMitSicheremTag(start.getFullYear(),start.getMonth()+(count+1)*step,start.getDate());
  return {...p,last:count>=0?d.isoAusDate(last):'',next:d.isoAusDate(next)};
 }
 function refreshCategoryEditor(){
  if(!active)return;$('categoryEditSave').disabled=false;if(mode==='details')return;
  const e=findEntry(active.kind,active.id),date=$(mode==='price'?'editCategoryDate':'editCategoryEndDate').value;
  const p=categoryEditorProposal(active.kind,e,mode,$('editCategoryAmount').value,date);$('categoryEditSave').disabled=!!p.error;
  if(mode==='price'){
   const valid=d.recurringDateValid(date),before=valid?d.isoAusDate(new Date(d.parseISODate(date).getTime()-86400000)):'';
   $('categoryBeforeLabel').textContent=valid?'Bis '+d.formatDatum(before):'Bisher';$('categoryBeforeValue').textContent=d.formatBetragText(d.recurringAmount(e,before||d.heuteISO()));
   $('categoryAfterLabel').textContent=valid?'Ab '+d.formatDatum(date):'Danach';$('categoryAfterValue').textContent=p.error?'—':d.formatBetragText(p.amount);
  }else{
   $('categoryBeforeLabel').textContent=p.period?'Berücksichtigt bis':active.kind==='einnahmen'?'Letzte Einnahme':active.kind==='geplante-ausgaben'?'Letzter Termin':'Letzte Zahlung';
   $('categoryBeforeValue').textContent=p.error?'—':d.formatDatum(p.period?date:p.last);
   $('categoryAfterLabel').textContent=p.error?'Danach':p.period?'Danach':'Ab '+d.formatDatum(p.next);
   $('categoryAfterValue').textContent=p.period?'Keine weitere Berücksichtigung':active.kind==='einnahmen'?'Keine Einnahme':active.kind==='geplante-ausgaben'?'Kein weiterer Termin':'Keine Zahlung';
  }
 }
 function saveEditCategoryEditor(){
  const scope=amountScope;amountScope=null;
  if(!active)return;const {kind,id,cfg}=active;
  if(mode==='details'){
   const entry=findEntry(kind,id),amountField=amountFields[kind],options=amountField&&$(amountField[1]+id+'Options');
   if(entry&&recurring(kind,entry)&&options&&!options.classList.contains('hidden')){
    const amount=d.parseBetrag($(amountField[0]+id)?.value);
    // Sparen zählt pro Gehaltszeitraum, deshalb gilt es dort ab dessen Beginn.
    const from=kind==='sparen-investieren'?d.isoAusDate(d.getGehaltszeitraum().start):d.heuteISO();
    if(!scope&&d.amountChangeNeedsScope(entry,amount,from)){
     d.askAmountScope(entry,amount,from,choice=>{amountScope=choice;d.saveEditCategoryEditor();});return;
    }
    if(scope?.date)scheduleAmountChange(kind,id,entry,scope.date);
   }
   context.session.state[cfg.state]=id;d[cfg.save](id);
   // A successful category save closes through finishCategoryEditor. Failed
   // validation/storage leaves the live form in place for correction/retry.
   if(active){context.session.state[cfg.state]=null;$('categoryEditError').textContent='Nicht gespeichert. Bitte die Angaben prüfen.';}
   return;
  }
  const e=findEntry(kind,id),p=categoryEditorProposal(kind,e,mode,$('editCategoryAmount').value,$(mode==='price'?'editCategoryDate':'editCategoryEndDate').value);
  if(p.error){$('categoryEditError').textContent=p.error;return;}
  if(mode==='end')e.wiederholungEnde=p.end;else e.betragsAenderungen=[...d.recurringChanges(e).filter(c=>c.ab!==p.date),{ab:p.date,betrag:p.amount}].sort((a,b)=>a.ab.localeCompare(b.ab));
  if(d.speichern()===false){$('categoryEditError').textContent='Nicht gespeichert. Bitte erneut versuchen.';return;}
  dismissCategoryEditor();d[cfg.render]();d.renderHomeUebersicht();d.renderUebersicht();
 }
 for(const name of ['editCategoryAmount','editCategoryDate','editCategoryEndDate'])for(const event of ['input','change'])$(name)?.addEventListener(event,refreshCategoryEditor);
 dialog?.addEventListener('cancel',event=>{event.preventDefault();d.cancelEditCategoryEditor();});
 // Only enable the scroll surface when its content actually exceeds its
 // viewport. Ignore subpixel rounding, which can create a 1px iOS scrollbar.
 for(const editorId of ['freshCostDialog','categoryEditDialog','categoryAddDialog']){
  const editor=$(editorId),surface=editor?.querySelector('.fc-content');if(!surface)continue;
  keepEditorScrollInside(editor,surface);
  let frame=0;
  const measure=()=>{
   frame=0;const canScroll=editor.hasAttribute('open')&&surface.clientHeight>0&&surface.scrollHeight-surface.clientHeight>1;
   if(surface.classList.contains('editor-can-scroll')!==canScroll)surface.classList.toggle('editor-can-scroll',canScroll);
   if(!canScroll&&surface.scrollTop)surface.scrollTop=0;
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(measure);};
  const resize=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
  const observeSize=()=>{resize?.disconnect();resize?.observe(surface);for(const child of surface.children)resize?.observe(child);};
  observeSize();
  const mutations=new MutationObserver(()=>{observeSize();schedule();});
  mutations.observe(editor,{attributes:true,childList:true,characterData:true,subtree:true,attributeFilter:['open','class','style','hidden']});
  editor.addEventListener('input',schedule);editor.addEventListener('change',schedule);editor.addEventListener('toggle',schedule,true);
  window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);document.fonts?.ready.then(schedule);
  schedule();
 }
 return {lockEditorBackground,unlockEditorBackground,openEditorLayer,closeEditorLayer,openCategoryEditor,dismissCategoryEditor,cancelEditCategoryEditor,finishCategoryEditor,setCategoryEditMode,refreshCategoryEditor,saveEditCategoryEditor,categoryEditorProposal};
});
