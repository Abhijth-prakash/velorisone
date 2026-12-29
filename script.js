const $ = s => document.querySelector(s)
const all = s => [...document.querySelectorAll(s)]
const reduce = matchMedia('(prefers-reduced-motion: reduce)')
const small = matchMedia('(max-width:740px)')
const compact = matchMedia('(max-width:768px)')
const header = $('header'), menu = $('#menu')
const chapters = all('article')
const sections = all('main section, footer')
const links = all('#nav a[href], .nav-cta')
const layers = all('.layer')
const clamp = x => Math.max(0, Math.min(1, x))
function toggle(open) {
  menu.setAttribute('aria-expanded', open)
  menu.firstChild.textContent = open ? 'Close ' : 'Menu '
}
menu.onclick = () => toggle(menu.getAttribute('aria-expanded') !== 'true')
document.addEventListener('click', e => {
  if (!menu.contains(e.target)) toggle(false)
})
header.addEventListener('focusout',e => { if (!header.contains(e.relatedTarget)) toggle(false) })
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
    toggle(false)
    menu.focus()
  }
})
small.onchange = () => toggle(false)

// Reveal editorial content once, keeping it readable without animation support.
if (!reduce.matches && 'IntersectionObserver' in window) {
  const reveal = new IntersectionObserver(entries=>{
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      entry.target.classList.add('arrived')
      reveal.unobserve(entry.target)
    }
  })
  all('#about [data-reveal]').forEach(element=>reveal.observe(element))
}

// Pointer and native scrolling share one frame budget.
let last = scrollY, targetX=0, targetY=0, x=0, y=0, frame=0
const seen = new Set(sections)
const observer = new IntersectionObserver(entries=>{
  for (const e of entries) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)
  request()
},{rootMargin:'120px'})
sections.forEach(s=>observer.observe(s))
function request(){if(!frame)frame=requestAnimationFrame(render)}
const home=$('#home'), story=$('#story'), dusk=$('.dusk')
home.onpointermove = e => {
  if(e.pointerType!=='mouse' || innerWidth<1001 || reduce.matches) return
  targetX=(e.clientX/innerWidth-.5)*14
  targetY=(e.clientY/innerHeight-.5)*10
  request()
}
home.onpointerleave=()=>{targetX=targetY=0;request()}
const colors=[[245,245,242],[255,255,255],[245,245,242],[255,255,255]]
function render(){
  frame=0
  const height=innerHeight, top=scrollY
  const bounds=sections.map(s=>s.getBoundingClientRect())
  const rects=chapters.map(s=>s.getBoundingClientRect())
  const active=bounds.at(-1).bottom<=height+2?sections.length-1:bounds.findLastIndex(r=>r.top<height*.4)
  const still=reduce.matches
  header.classList.toggle('scrolled',top>16)
  if(!compact.matches || top<80 || top<last || menu.getAttribute('aria-expanded')==='true'){
    header.classList.remove('reading')
  }else if(top>last){
    header.classList.add('reading')
  }
  last=top
  links.forEach(link=>{
    if(link.hash==='#'+sections[active]?.id)link.setAttribute('aria-current','location')
    else link.removeAttribute('aria-current')
  })
  x+=(targetX-x)*.1
  y+=(targetY-y)*.1
  if(seen.has(home)){
    const travel=still?0:clamp(top/bounds[0].height)
    const amount=travel*(small.matches?22:48)
    for(const layer of layers){
      const z=+layer.dataset.z
      layer.style.setProperty('--x',x*z+'px')
      layer.style.setProperty('--y',(y*z+amount*(.55-z))+'px')
    }
  }
  if(seen.has(story)){
    // Each photograph enters smoothly with organic easing as its chapter reaches the focal line.
    const smooth = v => v * v * (3 - 2 * v)
    const amounts=rects.map(r=>{
      const t=(height*.5-r.top)/Math.min(height*.58,r.height*.82)
      return still?Number(t>0):smooth(clamp(t+.5))
    })
    story.style.setProperty('--bottle',amounts[3])
    let paper=colors[0]
    amounts.slice(1).forEach((v,i)=>{paper=paper.map((n,j)=>Math.round(n+(colors[i+1][j]-n)*v))})
    story.style.setProperty('--paper','rgb('+paper.join(',')+')')
    story.style.setProperty('--arch',3.2+(50-3.2)*(1-amounts[1])+'%')
    story.style.setProperty('--milk',100*(1-amounts[1])+'%')
    story.style.setProperty('--drop',72*amounts[2]+'%')
    chapters.forEach((chapter,i)=>{
      const progress=smooth(clamp((height-rects[i].top)/height))
      chapter.style.setProperty('--drift',still?'0px':(progress-.5)*-24+'px')
      chapter.style.setProperty('--veil',still?'0%':(1-progress)*18+'%')
    })
  }
  if(!still&&seen.has($('footer')))dusk.style.setProperty('--set',(1-clamp(bounds.at(-1).top/height))*13+'%')
  if(Math.abs(targetX-x)+Math.abs(targetY-y)>.15)request()
}
addEventListener('scroll',request,{passive:true})
addEventListener('resize',()=>{request()})
reduce.addEventListener('change',request)
request()

// Keep the current photograph until its replacement has decoded.
function gallery(container,urls,initial,labels,onSelect) {
  let current=initial, desired=initial
  const images=urls.map((src,i)=>{
    const img=i===initial?container.querySelector('img'):new Image()
    if(i!==initial){img.src='assets/'+src;container.append(img)}
    img.alt=labels[i]
    img.setAttribute('aria-hidden',i!==initial)
    return img
  })
  // Warm up the four packshots, leaving lifestyle photos on their existing path.
  if(onSelect)images.forEach(img=>img.decode().catch(()=>{}))
  return async next=>{
    desired=next
    await images[next].decode().catch(()=>{})
    if(next!==desired || next===current || !images[next].naturalWidth)return
    const dir=next>current?1:-1
    images[current].style.setProperty('--from',(-dir*9)+'%')
    images[next].style.setProperty('--from',(dir*9)+'%')
    images[current].classList.remove('selected')
    images[current].setAttribute('aria-hidden',true)
    images[next].classList.add('selected')
    images[next].setAttribute('aria-hidden',false)
    current=next
    onSelect?.(next)
  }
}
const sizes=all('.sizes button')
const products=sizes.map(btn=>btn.textContent)
// Draft pack positioning for client approval. Composition and storage are shared.
const packCopy={
  100:{title:'A first taste',description:'Try a small bottle and get to know the gentle coconut aroma, one dish at a time.',uses:'Start with a spoonful in a warm pan with fresh curry leaves.'},
  200:{title:'For the baking shelf',description:'Keep a little coconut oil on hand for a weekend bake or a batch of granola.',uses:'Stir into granola before baking or use in homemade cakes and cookies.'},
  250:{title:'For everyday cooking',description:'A versatile size for the kitchen, from a quick breakfast to a slow evening curry.',uses:'Sauté vegetables, temper spices or add a gentle coconut note to a curry.'},
  500:{title:'For a busy kitchen',description:'Our largest bottle for frequent cooking, family meals and baking in larger batches.',uses:'Use for a shared pot of curry, a tray of roasted vegetables or a batch of loaves.'}
}
let selected=sizes.findIndex(btn=>btn.getAttribute('aria-pressed')==='true')
let committed=selected
const volume=$('.volume')
const enquiry=$('.enquiry')
// Overlap the alternatives in each grid cell so the longest sets its height.
const copyFields=all('#products [data-copy]').map(field=>products.map((size,i)=>{
  const line=document.createElement('span')
  const copy=packCopy[parseInt(size)]
  line.textContent=field.dataset.copy==='pack'?size+' bottle · Product of India':copy[field.dataset.copy]
  field.append(line)
  return line
}))
function displayPack(i){
  selected=i
  const size=products[i]
  sizes.forEach((btn,j)=>btn.setAttribute('aria-pressed',j===i))
  copyFields.forEach(lines=>lines.forEach((line,j)=>line.setAttribute('aria-hidden',j!==i)))
  volume.textContent=parseInt(size)
  $('.weight').textContent=size+' / Net weight '+sizes[i].dataset.weight+' g'
  enquiry.setAttribute('aria-label','Enquire about our oil, '+size)
  $('.stage').setAttribute('aria-label','View full-size '+size+' bottle')
}
displayPack(selected)
const showPack=gallery($('.photos'),products.map(p=>parseInt(p)+'.jpg'),selected,products.map(p=>'Veloris One '+p),i=>{
  displayPack(i)
  volume.getAnimations().forEach(animation=>animation.cancel())
  if(!reduce.matches)volume.animate([{opacity:.25,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:300,easing:'ease-out'})
})
function selectPack(i){
  committed=i
  showPack(i)
}
$('.sizes').onpointerleave=e=>{
  if(e.pointerType==='mouse')showPack(committed)
}
sizes.forEach((btn,i)=>{
  btn.onclick=()=>selectPack(i)
  btn.onpointerenter=e=>{
    if(e.pointerType==='mouse')showPack(i)
  }
  btn.onkeydown=e=>{
    const next={ArrowLeft:(i+sizes.length-1)%sizes.length,ArrowRight:(i+1)%sizes.length,Home:0,End:sizes.length-1}[e.key]
    if(next===undefined)return
    e.preventDefault()
    sizes[next].focus({preventScroll:true})
    selectPack(next)
  }
})
enquiry.onclick=()=>{
  const size=products[selected]
  $('#email').firstChild.textContent='Enquire about '+size+' '
  $('#email').href='mailto:Velorisone1@gmail.com?subject='+encodeURIComponent('Veloris One — '+size+' virgin coconut oil')
}
const dialog=$('dialog')
$('.stage').onclick=()=>{
  $('dialog img').src='assets/'+parseInt(products[selected])+'.jpg'
  $('dialog img').alt='Veloris One '+products[selected]
  dialog.showModal()
}
dialog.onclick=e=>{if(e.target!==$('dialog img'))dialog.close()}

const uses=all('.activities button')
const showScene=gallery($('.editorial'),uses.map((_,i)=>'velo-0'+(i+1)+'.webp'),0,uses.map(b=>b.textContent+' with Veloris One'))
all('.editorial img').forEach(img=>img.decode().catch(()=>{}))
let activity=0
function choose(n){
  activity=(n+uses.length)%uses.length
  showScene(activity)
  uses.forEach((btn,i)=>{
    btn.setAttribute('aria-expanded',activity===i)
    btn.nextElementSibling.setAttribute('aria-hidden',activity!==i)
  })
  $('.arrows span').textContent='0'+(activity+1)+' / 05'
}
uses.forEach((btn,i)=>{
  btn.onclick=()=>choose(i)
  // Layout changes can trigger pointerenter under a stationary mouse.
  btn.onpointermove=e=>{
    if(e.pointerType==='mouse' && i!==activity)choose(i)
  }
})
all('.arrows button').forEach((btn,i)=>btn.onclick=()=>choose(activity+(i?1:-1)))
let startX
$('.editorial').onpointerdown=e=>{startX=e.clientX}
$('.editorial').onpointerup=e=>{
  if(Math.abs(e.clientX-startX)>44)choose(activity+(startX>e.clientX?1:-1))
}
