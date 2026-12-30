const nav = document.querySelector('nav');
function rebuild() {
  nav.innerHTML = ['Overview','World','Inventory','Market','Documentation','Training',
    'Messages','Change server'].map(label => '<div class="menu__item"><div class="--flex --column"><div>'+label+'</div></div></div>').join('');
  document.querySelector('aside').innerHTML = '<div class="cursor"><b data-heading>Cursor</b> <output>24, 21</output></div>' +
    '<span data-label>Terrain</span> <output>01</output><br><span data-label>Energy</span> <output>300 / 300</output><hr>' +
    '<div class="construct"><b data-heading>Construct</b></div>' +
    ['Spawn','Extension','Road','Wall','Rampart','Tower','Container','Storage'].map(x => '<div data-label>'+x+'</div>').join('');
}
rebuild();
document.querySelector('#redraw').onclick = rebuild;
document.querySelector('#remove').onclick = () => {
  window[Symbol.for('screeps-ru-language')]?.stop();
  document.querySelector('#remove').disabled = true;
};
document.querySelector('.exit').onclick = () => {
  const panel = document.querySelector('section');
  panel.hidden = !panel.hidden;
  panel.style.display = panel.hidden ? 'none' : '';
  document.querySelector('.exit').textContent = panel.hidden ? 'Return to simulation' : 'Leave simulation';
};
const ctx = document.querySelector('canvas').getContext('2d');
for (let x=0;x<50;x++) for (let y=0;y<50;y++) {
  const h = Math.sin(x*.31)+Math.cos(y*.36)+Math.sin((x+y)*.43);
  ctx.fillStyle = h>1.3 ? '#363b43' : h< -1.6 ? '#24332c' : '#191c21';
  ctx.fillRect(x*10,y*10,9,9);
}
for (const [x,y,r,color] of [[245,215,16,'#a1e676'],[245,215,11,'#232833'],
  [245,215,6,'#ffe463'],[185,215,5,'white'],[185,235,5,'white'],[85,345,9,'#ffe463'],[405,125,9,'#ffe463']]) {
  ctx.fillStyle=color;
  ctx.beginPath();
  ctx.arc(x,y,r,0,Math.PI*2);
  ctx.fill();
}
