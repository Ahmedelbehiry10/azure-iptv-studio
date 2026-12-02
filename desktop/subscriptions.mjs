export function dateOnly(value){
 if(value==null||value===''||String(value)==='0')return '';const s=String(value).trim();
 if(/^\d{4}-\d\d-\d\d$/.test(s)){const t=new Date(s+'T12:00:00Z');return Number.isFinite(t.valueOf())&&t.toISOString().slice(0,10)===s?s:'';}
 const t=new Date(/^\d{9,13}$/.test(s)?Number(s)*(s.length>10?1:1000):s);return Number.isFinite(t.valueOf())?localDate(t):'';
}
const localDate=t=>[t.getFullYear(),String(t.getMonth()+1).padStart(2,'0'),String(t.getDate()).padStart(2,'0')].join('-');
export function readAccount(data){const a=data?.user_info;if(!a)throw Error('تعذر قراءة حساب المزود');
 const n=v=>/^\d+$/.test(String(v))?Number(v):null;return {expires:dateOnly(a.exp_date),unlimited:String(a.exp_date)==='0',status:String(a.auth)==='0'?'Disabled':String(a.status||'').slice(0,40),active:n(a.active_cons),max:n(a.max_connections),created:dateOnly(a.created_at),checked:Date.now(),trial:a.is_trial==null?null:String(a.is_trial)==='1'};}
export function editable(body,old={}){const date=String(body.renewalDate??old.renewalDate??'');if(date&&(!/^\d{4}-\d\d-\d\d$/.test(date)||dateOnly(date)!==date))throw Error('تاريخ الانتهاء غير صالح');return {renewalDate:date,notes:String(body.notes??old.notes??'').slice(0,400),reminder:typeof body.reminder==='boolean'?body.reminder:old.reminder!==false};}
export function accountView(p,now=new Date()){const a=p.accountInfo||{},expires=p.renewalDate||a.expires||'',days=expires?Math.round((Date.parse(expires)-Date.parse(localDate(now)))/86400000):null;return {...a,...editable({},p),expires,days,failed:!!p.checkFailed,due:p.reminder!==false&&days!==null&&days>=0&&days<=15&&p.remindedFor!==expires};}
