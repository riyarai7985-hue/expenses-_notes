(function(){
var KEY="kharcha-tx",BKEY="kharcha-budget";
var CATS=["Food","Travel","Study","Shopping","Bills","Fun","Pocket money","Other"];
var COL=["#3D4DB7","#C23B3B","#1E7F54","#D69E2E","#8E44AD","#16A5B8","#E67E22","#7F8C8D"];
var MON=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
var tx=[],budget=0,filter="all",editId=null,user=null,db=null,auth=null,unsub=null;
var $=function(id){return document.getElementById(id)};
var fmt=function(n){return "₹"+Math.round(n).toLocaleString("en-IN")};
var today=new Date().toISOString().slice(0,10);
var pad=function(n){return n<10?"0"+n:""+n};

function load(){
  try{var r=localStorage.getItem(KEY);if(r){var p=JSON.parse(r);if(Array.isArray(p))return p;}}catch(e){}
  return [
    {id:1,type:"in",amt:5000,cat:"Pocket money",date:today,note:"Monthly allowance"},
    {id:2,type:"out",amt:180,cat:"Food",date:today,note:"Canteen lunch"},
    {id:3,type:"out",amt:450,cat:"Study",date:today,note:"Notebooks and pens"}
  ];
}
function save(){
  try{localStorage.setItem(KEY,JSON.stringify(tx));localStorage.setItem(BKEY,budget);}catch(e){}
  if(user&&db)db.doc("users/"+user.uid).set({tx:tx,budget:budget}).catch(function(){});
}
function monthKey(d){return d.slice(0,7)}

CATS.forEach(function(c){var o=document.createElement("option");o.value=o.textContent=c;$("cat").appendChild(o)});
$("date").value=today;

function renderBudget(){
  var m=monthKey(today),spent=0;
  tx.forEach(function(t){if(t.type==="out"&&monthKey(t.date)===m)spent+=t.amt});
  var f=$("bfill"),msg=$("bmsg");
  msg.className="bmsg";
  if(!(budget>0)){f.style.width="0";msg.textContent="Set a monthly limit to get a warning when you cross it.";return;}
  var pct=spent/budget*100;
  f.style.width=Math.min(100,pct)+"%";
  f.style.background=pct>=100?"var(--out)":pct>=80?"#D69E2E":"var(--in)";
  if(pct>=100){msg.className="bmsg over";msg.textContent="Limit crossed: you spent "+fmt(spent-budget)+" more than your "+fmt(budget)+" budget this month.";}
  else if(pct>=80){msg.className="bmsg warn";msg.textContent="Careful: you have used "+Math.round(pct)+"% of your budget. "+fmt(budget-spent)+" left this month.";}
  else msg.textContent=fmt(budget-spent)+" left of your "+fmt(budget)+" budget this month.";
}

function renderCharts(){
  var by={},exp=0;
  tx.forEach(function(t){if(t.type==="out"){by[t.cat]=(by[t.cat]||0)+t.amt;exp+=t.amt;}});
  var keys=Object.keys(by).sort(function(a,b){return by[b]-by[a]});
  var lg=$("legend");lg.textContent="";
  if(!keys.length){$("pie").style.background="var(--bg)";lg.textContent="No expenses yet.";}
  else{
    var acc=0,stops=[];
    keys.forEach(function(k,i){
      var c=COL[i%COL.length],p=by[k]/exp*100;
      stops.push(c+" "+acc+"% "+(acc+p)+"%");acc+=p;
      var d=document.createElement("div"),dot=document.createElement("i"),n=document.createElement("span"),v=document.createElement("b");
      dot.style.background=c;n.textContent=k;v.textContent=fmt(by[k]);
      d.append(dot,n,v);lg.appendChild(d);
    });
    $("pie").style.background="conic-gradient("+stops.join(",")+")";
  }
  var ms=[],mx=1,i;
  for(i=5;i>=0;i--){
    var d=new Date();d.setDate(1);d.setMonth(d.getMonth()-i);
    var key=d.getFullYear()+"-"+pad(d.getMonth()+1),s=0;
    tx.forEach(function(t){if(t.type==="out"&&monthKey(t.date)===key)s+=t.amt});
    ms.push({l:MON[d.getMonth()],v:s});if(s>mx)mx=s;
  }
  var box=$("months");box.textContent="";
  ms.forEach(function(m){
    var c=document.createElement("div"),b=document.createElement("i"),l=document.createElement("span");
    b.style.height=(m.v/mx*80)+"px";b.title=fmt(m.v);l.textContent=m.l;
    c.append(b,l);box.appendChild(c);
  });
}

function startEdit(t){
  editId=t.id;
  document.querySelector('input[name="type"][value="'+t.type+'"]').checked=true;
  $("amt").value=t.amt;$("cat").value=t.cat;$("date").value=t.date;$("note").value=t.note||"";
  $("ftitle").textContent="Edit transaction";$("add").textContent="Save changes";$("cancel").hidden=false;
  $("amt").scrollIntoView({behavior:"smooth",block:"center"});$("amt").focus();
}
function stopEdit(){
  editId=null;$("amt").value="";$("note").value="";$("date").value=today;
  $("ftitle").textContent="Add transaction";$("add").textContent="Add transaction";$("cancel").hidden=true;$("err").textContent="";
}

function filtered(){
  var q=$("q").value.trim().toLowerCase(),f=$("from").value,to=$("to").value;
  return tx.filter(function(t){
    if(filter!=="all"&&t.type!==filter)return false;
    if(q&&((t.note||"")+" "+t.cat).toLowerCase().indexOf(q)<0)return false;
    if(f&&t.date<f)return false;
    if(to&&t.date>to)return false;
    return true;
  }).sort(function(a,b){return b.date.localeCompare(a.date)||b.id-a.id});
}

function render(){
  var inc=0,exp=0;
  tx.forEach(function(t){if(t.type==="in")inc+=t.amt;else exp+=t.amt});
  $("bal").textContent=fmt(inc-exp);$("inc").textContent=fmt(inc);$("exp").textContent=fmt(exp);
  renderBudget();renderCharts();
  var ul=$("list");ul.textContent="";
  var items=filtered();
  if(!items.length){var e=document.createElement("li");e.className="empty";e.textContent="No transactions match. Add one or clear the filters.";ul.appendChild(e);}
  items.forEach(function(t){
    var li=document.createElement("li");li.className="tx";
    var d=document.createElement("div");d.textContent=t.note||t.cat;
    var s=document.createElement("small");s.textContent=t.cat+", "+t.date;d.appendChild(s);
    var a=document.createElement("span");a.className="amt "+t.type;a.textContent=(t.type==="in"?"+":"−")+fmt(t.amt);
    var ed=document.createElement("button");ed.className="ed";ed.type="button";ed.textContent="✎";ed.setAttribute("aria-label","Edit transaction");
    ed.onclick=function(){startEdit(t)};
    var x=document.createElement("button");x.className="del";x.type="button";x.textContent="×";x.setAttribute("aria-label","Delete transaction");
    x.onclick=function(){if(editId===t.id)stopEdit();tx=tx.filter(function(z){return z.id!==t.id});save();render();};
    li.append(d,a,ed,x);ul.appendChild(li);
  });
}

$("add").onclick=function(){
  var amt=parseFloat($("amt").value);
  if(!(amt>0)){$("err").textContent="Enter an amount greater than 0.";$("amt").focus();return;}
  var rec={type:document.querySelector('input[name="type"]:checked').value,amt:amt,cat:$("cat").value,date:$("date").value||today,note:$("note").value.trim()};
  if(editId){tx=tx.map(function(t){return t.id===editId?Object.assign({},t,rec):t});}
  else{rec.id=Date.now();tx.push(rec);}
  stopEdit();save();render();
};
$("cancel").onclick=stopEdit;
$("setb").onclick=function(){budget=Math.max(0,parseFloat($("budget").value)||0);save();render();};
["q","from","to"].forEach(function(id){$(id).oninput=render});
$("filters").onclick=function(e){
  var f=e.target.getAttribute("data-f");if(!f)return;
  filter=f;
  Array.prototype.forEach.call($("filters").querySelectorAll("[data-f]"),function(b){b.setAttribute("aria-pressed",b.getAttribute("data-f")===f)});
  render();
};
$("csv").onclick=function(){
  var q=function(v){return '"'+String(v==null?"":v).replace(/"/g,'""')+'"'};
  var rows=[["Date","Type","Category","Amount","Note"].map(q).join(",")];
  tx.slice().sort(function(a,b){return a.date.localeCompare(b.date)}).forEach(function(t){
    rows.push([t.date,t.type==="in"?"Income":"Expense",t.cat,t.amt,t.note].map(q).join(","));
  });
  var blob=new Blob(["\uFEFF"+rows.join("\n")],{type:"text/csv;charset=utf-8"});
  var a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="kharcha-"+today+".csv";
  document.body.appendChild(a);a.click();a.remove();
};
$("theme").onclick=function(){
  var r=document.documentElement,dark=r.getAttribute("data-theme")?r.getAttribute("data-theme")==="dark":matchMedia("(prefers-color-scheme:dark)").matches;
  r.setAttribute("data-theme",dark?"light":"dark");$("theme").textContent=dark?"Dark mode":"Light mode";
};

function drawAuth(){
  var box=$("auth");box.textContent="";
  var b=document.createElement("button");b.type="button";b.className="theme";
  if(user){
    var n=document.createElement("span");n.textContent=user.displayName||user.email;box.appendChild(n);
    b.textContent="Sign out";b.onclick=function(){auth.signOut()};
  }else{
    b.textContent="Sign in with Google";
    b.onclick=function(){auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()).catch(function(e){alert("Sign-in failed: "+e.message)})};
  }
  box.appendChild(b);
}
var cfg=window.FIREBASE_CONFIG;
if(cfg&&cfg.apiKey&&window.firebase){
  firebase.initializeApp(cfg);auth=firebase.auth();db=firebase.firestore();
  auth.onAuthStateChanged(function(u){
    user=u;if(unsub){unsub();unsub=null}
    drawAuth();
    if(u){
      unsub=db.doc("users/"+u.uid).onSnapshot(function(s){
        if(s.exists){var d=s.data();tx=d.tx||[];budget=d.budget||0;$("budget").value=budget||"";render();}
        else save();
      });
    }
  });
  drawAuth();
}
tx=load();
try{budget=+localStorage.getItem(BKEY)||0}catch(e){}
$("budget").value=budget||"";
render();
})();
