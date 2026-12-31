const $ = s => document.querySelector(s)
const all = s => [...document.querySelectorAll(s)]
all('[data-whatsapp]').forEach(link=>{
  link.href=whatsappLinks[link.dataset.whatsapp]
  link.target='_blank'
  link.rel='noopener noreferrer'
})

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
const home=$('#home'), story=$('#story')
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
  // Warm up the four packshots.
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
const dialog=$('dialog')
$('.stage').onclick=()=>{
  $('dialog img').src='assets/'+parseInt(products[selected])+'.jpg'
  $('dialog img').alt='Veloris One '+products[selected]
  dialog.showModal()
}
dialog.onclick=e=>{if(e.target!==$('dialog img'))dialog.close()}

// Header film: plays only while on screen, and stays paused once the visitor pauses it.
{
  const film=document.querySelector('.hero-film video'), toggle=document.querySelector('.film-toggle')
  const filmMode=matchMedia(film.querySelector('source').media)
  let held=false, visible=false
  // Video sources are not automatically reselected on viewport changes.
  filmMode.addEventListener('change',()=>{
    film.autoplay=visible&&!held&&filmMode.matches
    film.load()
  })
  const sync=()=>{
    toggle.classList.toggle('paused',film.paused)
    toggle.setAttribute('aria-label',film.paused?'Play background film':'Pause background film')
  }
  film.addEventListener('play',sync)
  film.addEventListener('pause',sync)
  toggle.onclick=()=>{
    held=!film.paused
    held?film.pause():film.play().catch(()=>{})
  }
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting
    if(visible&&filmMode.matches&&!held)film.play().catch(()=>{})
    else film.pause()
  }).observe(film)
  sync()
}

// Menu highlight: follows the pointer or keyboard focus, rests on the current section.
{
  const nav=document.querySelector('#nav'), items=[...nav.querySelectorAll('a:not(.mobile-contact)')]
  const pill=document.createElement('span')
  pill.className='nav-pill'
  pill.setAttribute('aria-hidden','true')
  nav.prepend(pill)
  let over=null
  const place=()=>{
    const target=over||items.find(a=>a.hasAttribute('aria-current'))
    items.forEach(a=>a.classList.toggle('on',a===target))
    nav.classList.toggle('hovering',!!over)
    pill.style.opacity=target?1:0
    if(!target)return
    pill.style.setProperty('--at',target.offsetLeft+'px')
    pill.style.setProperty('--w',target.offsetWidth+'px')
  }
  const settle=()=>{
    nav.classList.add('settling')
    place()
    pill.offsetWidth
    nav.classList.remove('settling')
  }
  items.forEach(a=>{
    a.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse'){over=a;place()}})
    a.addEventListener('focus',()=>{if(a.matches(':focus-visible')){over=a;place()}})
    a.addEventListener('blur',()=>{over=null;place()})
  })
  nav.addEventListener('pointerleave',()=>{over=null;place()})
  new MutationObserver(place).observe(nav,{subtree:true,attributeFilter:['aria-current']})
  new ResizeObserver(settle).observe(nav)
  nav.classList.add('glide')
  settle()
}

// Everyday uses: reveal all five photos from the bottle on one shared timeline.
{
  const scene=$('.uses-scene'), photo=$('.uses-photo'), ring=$('.uses-ring')
  const items=all('.uses-orbit li'), circles=all('.uses-ring circle')
  // Order: right top, right middle, right bottom, left middle, left bottom.
  const ANGLES=[-50,0,50,180,130]
  const rad=d=>d*Math.PI/180
  const ease=t=>t*t*(3-2*t)
  let slots=[], cx=0, cy=0, progress=0, frameId=0
  const measure=()=>{
    const w=scene.clientWidth, h=scene.clientHeight
    const pad=parseFloat(getComputedStyle($('.uses-title')).left)
    const tall=w<=740||w/h<=.9
    cx=w/2
    // The middle of the bottle is 48% of the way down the photograph.
    cy=photo.offsetTop+photo.clientHeight*.477
    let size
    if(tall){
      size=Math.min(w*.2,h*.105)
      const text=Math.min(w*.29,230), x=w/2-pad*.6-text/2
      const top=$('.uses-title').offsetTop+$('.uses-title').offsetHeight+size*.5+h*.03
      items.forEach(li=>{li.style.setProperty('--s',size+'px');li.style.setProperty('--tw',text+'px')})
      const foot=h-size*.22-Math.max(...items.map(li=>li.lastElementChild.offsetHeight))-12, at=f=>top+(foot-top)*f
      cy=at(.5)
      slots=[[x,at(0)],[x,at(.5)],[x,at(1)],[-x,at(.22)],[-x,at(.76)]].map(([dx,y])=>({x:dx,y:y-cy,text}))
    }else{
      const bar=parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)||90
      const radius=Math.min(w*.24,(cy-bar)*.92)
      size=radius*.4
      slots=ANGLES.map(a=>{
        const x=Math.cos(rad(a))*radius, y=Math.sin(rad(a))*radius
        return {x,y,text:Math.min(cx-pad-Math.abs(x)-size*.12,w*.215)}
      })
      const bottle=Math.max(w/1672,photo.clientHeight/941)*286
      $('.uses-ring .gap').setAttribute('x',cx-bottle/2)
      $('.uses-ring .gap').setAttribute('width',bottle)
      circles.forEach(c=>{c.setAttribute('cx',cx);c.setAttribute('cy',cy);c.setAttribute('r',radius)})
    }
    items.forEach((li,i)=>{
      li.style.setProperty('--s',size+'px')
      li.style.setProperty('--tw',slots[i].text+'px')
      li.classList.toggle('left',slots[i].x<0)
    })
  }
  const paint=p=>{
    ring.style.setProperty('--draw',1-clamp(p/.72))
    ring.style.setProperty('--seen',clamp((p-.6)/.12))
    const k=ease(p), opacity=ease(clamp(p*3)), text=ease(clamp((p-.6)/.4))
    items.forEach((li,i)=>{
      const {x,y}=slots[i]
      // A shallow arc from the centre that lands exactly on the measured slot.
      const arc=.55*k*(1-k)
      li.style.transform=`translate(${cx+x*k-y*arc}px,${cy+y*k+x*arc}px) scale(${.2+.8*k})`
      li.style.opacity=opacity
      li.style.setProperty('--text',text)
    })
  }
  const layout=()=>{
    measure()
    paint(progress)
  }
  layout()
  new ResizeObserver(layout).observe(scene)
  document.fonts?.ready.then(layout)

  if(!('IntersectionObserver' in window)){
    progress=1
    paint(progress)
  }else{
    let inside=false
    const animate=()=>{
      cancelAnimationFrame(frameId)
      const from=progress, to=inside||reduce.matches?1:0
      if(reduce.matches || from===to){
        progress=to
        paint(progress)
        return
      }
      // Reverse from the current frame instead of restarting or queuing motion.
      const duration=(inside?1100:420)*Math.abs(to-from)
      const start=performance.now()
      const step=time=>{
        const t=clamp((time-start)/duration)
        progress=t===1?to:from+(to-from)*t
        paint(progress)
        if(t<1)frameId=requestAnimationFrame(step)
      }
      frameId=requestAnimationFrame(step)
    }
    // Leave a wide buffer between entry and exit, even in short landscape views.
    let observer, visibleFraction
    const observe=()=>{
      const fraction=Math.min(1,innerHeight/scene.offsetHeight)
      if(fraction===visibleFraction)return
      visibleFraction=fraction
      observer?.disconnect()
      const enter=.65*fraction, exit=.18*fraction
      observer=new IntersectionObserver(entries=>{
        const wasInside=inside
        for(const entry of entries){
          if(entry.intersectionRatio>=enter)inside=true
          else if(entry.intersectionRatio<exit)inside=false
        }
        if(wasInside!==inside)animate()
      },{threshold:[exit,enter]})
      observer.observe(scene)
    }
    observe()
    addEventListener('resize',observe)
    reduce.addEventListener('change',animate)
    if(reduce.matches)animate()
  }
}

// Leadership
const leaders = [
  {
    name: 'Jahfar Kanneth', role: 'Co-Founder | Operations & Brand Leadership',
    image: 'veloris-jahfar-natural.webp', width: 640, height: 800,
    bio: "Jahfar Kanneth focuses on business planning, operational management, brand guidelines, and organisational leadership at Veloris One. He oversees internal coordination, operational efficiency, quality standards, and the consistent delivery of products and services. His approach emphasises effective execution, brand integrity, and structured business management."
  },
  {
    name: 'Aslam', role: 'Partner & Head of Sales',
    image: 'veloris-aslam-natural-black.webp', width: 640, height: 800,
    bio: "With approximately four years of professional sales experience, Aslam leads the sales function at Veloris One. He is responsible for developing sales strategies, managing the sales team, strengthening customer relationships, and establishing retail and distribution networks. His primary focus is expanding the brand’s market presence across India and driving revenue growth."
  },
  {
    name: 'Ameer Suhail', role: 'Co-Founder | Innovation & Investments',
    image: 'veloris-ameer-matched-natural.webp', width: 640, height: 800,
    bio: "Ameer Suhail focuses on exploring new business ideas, developing innovative products, and identifying strategic investment opportunities at Veloris One. His entrepreneurial approach centres on product innovation, product presentation, and business diversification, with an emphasis on identifying future opportunities and expanding the company's product portfolio."
  },
]

const team = $('#teams')
const biographies = team.querySelector('.biographies')
function leadershipCard(person, index) {
  const item = $('#leader').content.firstElementChild.cloneNode(true)
  const button = item.querySelector('.portrait')
  item.querySelector('h3').textContent = person.name
  item.querySelector('.designation').textContent = person.role
  Object.assign(item.querySelector('img'), {
    width: person.width, height: person.height,
    alt: 'Portrait of ' + person.name,
    src: 'assets/' + person.image
  })
  const bio = document.createElement('p')
  bio.id = 'leader-bio-' + index
  bio.textContent = person.bio
  bio.setAttribute('aria-hidden', 'true')
  biographies.append(bio)
  button.setAttribute('aria-controls', bio.id)
  button.setAttribute('aria-label', 'Biography of ' + person.name)
  button.onpointerenter = e => {
    if (e.pointerType === 'mouse') selectLeader(index)
  }
  button.onclick = e => {
    const toggle = e.pointerType !== 'mouse' || !e.detail
    selectLeader(toggle && button.ariaExpanded === 'true' ? -1 : index)
  }
  return item
}
const profiles = leaders.map(leadershipCard)
team.querySelector('.people').append(...profiles)
function selectLeader(index) {
  team.classList.toggle('has-profile', index >= 0)
  profiles.forEach((item, i) => {
    item.querySelector('button').setAttribute('aria-expanded', i === index)
    biographies.children[i].setAttribute('aria-hidden', i !== index)
  })
}
team.onpointerleave = e => {
  if (e.pointerType === 'mouse') selectLeader(-1)
}
team.addEventListener('keydown', e => {
  if (e.key === 'Escape') selectLeader(-1)
})
team.addEventListener('focusout', e => {
  if (!team.contains(e.relatedTarget)) selectLeader(-1)
})
