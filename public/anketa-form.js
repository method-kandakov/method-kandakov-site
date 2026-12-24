const config=window.FORM_CONFIG;
const questionnaire=window.KANDAKOV_CONFIG?.questionnaires||{};
const key=`mk-form-${config.product.toLowerCase()}`;
let state={step:0,data:JSON.parse(localStorage.getItem(key)||'{}')};
const root=document.getElementById('app'),bar=document.querySelector('.progress span'),count=document.querySelector('.step-count');
const query=new URLSearchParams(location.search);
const accessToken=query.get('token')||'';
const orderNumber=query.get('order')||'';
if (config.questions.every(q => q.optional || state.data[q.id])) {
  const firstUnanswered = config.questions.findIndex(q => q.optional && !Object.hasOwn(state.data, q.id));
  state.step = firstUnanswered === -1 ? config.questions.length : firstUnanswered;
}

const questionLimit = 700;
const contextQuestions = config.questions.filter(q => q.questionnaireContext);

function mainQuestion(data) {
  const answers = [data.question || ''];
  for (const q of contextQuestions) {
    if (data[q.id]) answers.push(q.shortLabel + ': ' + data[q.id]);
  }
  return answers.filter(Boolean).join('\n\n');
}

function countsTowardsQuestionLimit(q) {
  return config.product === 'ПКЧ' && (q.id === 'question' || q.questionnaireContext);
}

function showQuestionBudget(q) {
  if (!countsTowardsQuestionLimit(q)) return;
  const field = document.getElementById('field');
  const budget = document.getElementById('question-budget');
  function update() {
    const length = mainQuestion({...state.data, [q.id]: field.value.trim()}).length;
    budget.textContent = 'Всего в ответах: ' + length + ' из ' + questionLimit + ' знаков';
  }
  field.addEventListener('input', update);
  update();
}
function esc(v=''){return String(v).replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[m]))}
function control(q){const v=state.data[q.id]||'';if(q.type==='textarea')return `<textarea class="control" id="field" maxlength="${q.max||1000}" placeholder="${q.placeholder||''}">${esc(v)}</textarea>`;if(q.type==='radio')return `<div class="choice-grid">${q.options.map(o=>`<label class="choice"><input type="radio" name="choice" value="${esc(o)}" ${v===o?'checked':''}><span>${o}</span></label>`).join('')}</div>`;if(q.type==='consent')return `<label class="choice consent-choice"><input id="field" type="checkbox" ${v==='yes'?'checked':''}><span>Я даю <a href="consent.html" target="_blank" rel="noopener">согласие на обработку персональных данных</a> и ознакомлен(а) с <a href="privacy.html" target="_blank" rel="noopener">Политикой обработки персональных данных</a>.</span></label>`;return `<input class="control" id="field" type="${q.type||'text'}" value="${esc(v)}" placeholder="${q.placeholder||''}" ${q.autocomplete?`autocomplete="${q.autocomplete}"`:''}>`}
function render(){const total=config.questions.length+1;const q=config.questions[state.step];bar.style.width=`${Math.round((state.step/total)*100)}%`;count.textContent=`${Math.min(state.step+1,total)} / ${total}`;if(state.step===config.questions.length){renderReview();return}
root.innerHTML=`<div class="eyebrow">${config.product} · исходные данные</div><h1 class="title">${q.title}</h1>${q.text?`<p class="lead">${q.text}</p>`:''}<div class="card"><div class="field"><label for="field">${q.label}</label>${q.hint?`<div class="hint">${q.hint}</div>`:''}${control(q)}${countsTowardsQuestionLimit(q)?'<div class="hint" id="question-budget"></div>':''}<div class="error" id="error">${q.error||'Заполните это поле'}</div></div><div class="actions">${state.step?'<button class="btn secondary" id="back">Назад</button>':''}<button class="btn" id="next">${state.step===config.questions.length-1?'К отправке':'Продолжить'}</button></div></div>`;
showQuestionBudget(q);
if(state.step)document.getElementById('back').onclick=()=>{save(false);state.step--;render()};document.getElementById('next').onclick=async()=>{if(!save(true))return;const step=state.step;if(config.product==='СПКЧ'&&q.id==='pkch_code'){const button=document.getElementById('next');button.disabled=true;button.textContent='Проверяем ПКЧ…';try{if(!accessToken||!orderNumber)throw Error('invalid_token');const response=await fetch(questionnaire.endpoint+'?action=pkch-reference',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({orderNumber,accessToken,email:state.data.email,pkchCode:state.data.pkch_code})});const result=await response.json().catch(()=>({}));if(!response.ok||!result.ok||!result.valid)throw Error(result.error||'reference_unavailable');}catch(error){if(state.step!==step)return;const box=document.getElementById('error');box.textContent=referenceError(error.message);box.style.display='block';button.disabled=false;button.textContent='Проверить ещё раз';return;}if(state.step!==step)return;}state.step++;render()};if(q.type!=='consent')document.getElementById('field')?.focus()}
function save(validate){const q=config.questions[state.step];let el=document.getElementById('field');let v=q.type==='radio'?(document.querySelector('input[name="choice"]:checked')?.value||''):q.type==='consent'?(el?.checked?'yes':''):(el?.value.trim()||'');if(validate&&!v&&!q.optional){document.getElementById('error').style.display='block';return false}if(q.type==='email'&&validate&&!/^\S+@\S+\.\S+$/.test(v)){const e=document.getElementById('error');e.textContent='Проверьте адрес электронной почты';e.style.display='block';return false}if(validate&&countsTowardsQuestionLimit(q)&&mainQuestion({...state.data,[q.id]:v}).length>questionLimit){const e=document.getElementById('error');e.textContent='Сократите этот ответ: главный вопрос и дополнительные ответы вместе должны уместиться в 700 знаков.';e.style.display='block';return false}state.data[q.id]=v;localStorage.setItem(key,JSON.stringify(state.data));return true}
function referenceError(code){return ({invalid_pkch_reference:'Не удалось подтвердить ПКЧ по этому коду или номеру заказа и указанной почте. Проверьте данные. Если Карта оформлена на другую почту, напишите на info@methodkandakov.com.',email_mismatch:'Укажите ту же почту, на которую пришла персональная ссылка на анкету СПКЧ.',invalid_token:'Откройте персональную ссылку на анкету из письма после оплаты.'})[code]||'Не удалось проверить ПКЧ. Ответы сохранены — попробуйте ещё раз.'}
function payload(){const common={formType:config.product,name:state.data.name,email:state.data.email,product:config.product,orderNumber,accessToken,consent:true,consentVersion:questionnaire.consentVersion||'2026-09-19',privacyVersion:questionnaire.privacyVersion||'2026-09-19'};return config.product==='ПКЧ'?{...common,birthDate:state.data.birthdate,birthTime:state.data.birthtime,birthTimeAccuracy:state.data.accuracy,birthPlace:state.data.birthplace,mainQuestion:mainQuestion(state.data)}:{...common,pkchCode:state.data.pkch_code,ninetyDayTask:state.data.goal}}
function renderReview(){const hasToken=/^[0-9a-f]{64}$/.test(accessToken)&&/^\d+$/.test(orderNumber);const active=questionnaire.enabled===true||hasToken;const lead=!active?'Приём анкет пока не открыт. Ваши ответы не передаются и сохранены только на этом устройстве.':!hasToken?'Для безопасной отправки откройте персональную ссылку на анкету, полученную после оплаты.':'Проверьте данные и отправьте анкету в защищённое российское хранилище.';root.innerHTML=`<section class="success"><div class="seal">→</div><div class="eyebrow">Анкета ещё не отправлена</div><h1 class="title">Проверьте и отправьте ответы</h1><p class="lead">${lead}</p><div class="summary" id="submit-status">${active&&hasToken?'После успешной отправки вы получите подтверждение.':'Вы можете вернуться и проверить ответы. Не очищайте данные браузера, если хотите сохранить их на этом устройстве.'}</div><div class="actions"><button class="btn secondary" id="edit">Проверить ответы</button>${active&&hasToken?'<button class="btn" id="submit">Отправить анкету</button>':''}</div></section>`;document.getElementById('edit').onclick=()=>{state.step=0;render()};document.getElementById('submit')?.addEventListener('click',submit)}
async function submit(){const button=document.getElementById('submit'),status=document.getElementById('submit-status');if(config.product==='ПКЧ'&&mainQuestion(state.data).length>questionLimit){status.textContent='Сократите главный вопрос или дополнительные ответы до 700 знаков вместе.';return;}button.disabled=true;button.textContent='Отправляем…';try{const response=await fetch(questionnaire.endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload())});const result=await response.json().catch(()=>({}));if(!response.ok||!result.ok)throw new Error(result.error||'request_failed');localStorage.removeItem(key);status.textContent=`Анкета принята. Номер: ${result.id}`+(result.ownerNotified===true?' Уведомление с ответами отправлено владельцу.':' Анкета сохранена; отправка уведомления владельцу пока не подтверждена.');document.querySelector('.success .eyebrow').textContent='Анкета отправлена';document.querySelector('.success .title').textContent='Спасибо, '+(state.data.name||'');document.querySelector('.success .seal').textContent='✓';button.remove();document.getElementById('edit')?.remove()}catch(error){const messages={submissions_disabled:'Приём анкет пока не открыт.',invalid_token:'Персональная ссылка недействительна.',email_mismatch:'Укажите в анкете ту же почту, на которую пришло письмо с персональной ссылкой.',invalid_pkch_reference:referenceError('invalid_pkch_reference'),required_fields:'Проверьте обязательные поля.',origin_not_allowed:'Отправка с этого адреса запрещена.'};status.textContent=messages[error.message]||'Не удалось отправить анкету. Ответы сохранены на этом устройстве — попробуйте позже.';button.disabled=false;button.textContent='Отправить ещё раз'}}
render();
