
document.addEventListener('click',e=>{
 const add=e.target.closest('[data-add]'); if(add){let n=document.querySelector('[data-cart-count]');if(n)n.textContent=String(Number(n.textContent||0)+1);add.textContent='Added ✓';}
 const tab=e.target.closest('[data-tab]'); if(tab){document.querySelectorAll('[data-tab]').forEach(x=>x.classList.remove('active'));tab.classList.add('active');}
});
document.querySelectorAll('form[data-demo]').forEach(f=>f.addEventListener('submit',e=>{e.preventDefault();const b=f.querySelector('button[type=submit]');if(b){b.textContent='Saved successfully ✓';b.disabled=true;}}));
