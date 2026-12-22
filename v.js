/* Counts one page view (a daily total only, no cookies) and fills the install count where a page has an element with id "users". */
(function(){
  var A='https://ostazai-server-production.up.railway.app/api/mep';
  if(/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || navigator.webdriver) return;
  var pg=(location.pathname.replace(/^\/+|\/+$/g,'').split('/')[0] || 'home').replace(/\.html$/,'');
  try{ fetch(A+'/visit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({page:pg}),keepalive:true}).catch(function(){}); }catch(e){}
  var el=document.getElementById('users');
  if(el) fetch(A+'/info?p=web').then(function(r){ return r.json(); }).then(function(j){
    var n=Math.floor((+j.installs||0)/50)*50;
    if(n>=500){ el.textContent='Installed by '+n.toLocaleString('en-US')+'+ mud engineers and mud loggers'; el.hidden=false; }
  }).catch(function(){});
})();
