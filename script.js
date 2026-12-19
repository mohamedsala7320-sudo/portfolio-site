/* scroll progress */
const bar = document.getElementById('progress');
addEventListener('scroll', () => {
  const h = document.documentElement;
  bar.style.width = (h.scrollTop / (h.scrollHeight - h.clientHeight) * 100) + '%';
});

/* reveal on scroll + counters */
const io = new IntersectionObserver((entries) => {
  entries.forEach(e => {
    if (!e.isIntersecting) return;
    e.target.classList.add('show');
    e.target.querySelectorAll('[data-count]').forEach(countUp);
    io.unobserve(e.target);
  });
}, { threshold: 0.15 });
document.querySelectorAll('.reveal').forEach(el => io.observe(el));

function countUp(el) {
  const target = +el.dataset.count, suffix = el.dataset.suffix || '';
  const start = performance.now(), dur = 1400;
  (function tick(now) {
    const p = Math.min((now - start) / dur, 1);
    el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3))) + suffix;
    if (p < 1) requestAnimationFrame(tick);
  })(start);
}

/* typing effect */
const roles = [
  'Cloud DevOps Engineer',
  'Infrastructure as Code with Terraform',
  'CI/CD with Jenkins & Argo CD',
  'Containers on Kubernetes'
];
const typed = document.getElementById('typed');
let r = 0, c = 0, del = false;
function type() {
  const word = roles[r];
  typed.textContent = word.slice(0, c);
  if (!del && c === word.length) { del = true; return setTimeout(type, 1500); }
  if (del && c === 0) { del = false; r = (r + 1) % roles.length; }
  c += del ? -1 : 1;
  setTimeout(type, del ? 35 : 70);
}
type();

/* tilt on hero image */
const tilt = document.getElementById('tilt');
tilt.parentElement.addEventListener('mousemove', (e) => {
  const b = tilt.getBoundingClientRect();
  const x = (e.clientX - b.left) / b.width - 0.5;
  const y = (e.clientY - b.top) / b.height - 0.5;
  tilt.style.transform = `rotateY(${x * 10}deg) rotateX(${-y * 10}deg)`;
});
tilt.parentElement.addEventListener('mouseleave', () => { tilt.style.transform = ''; });

/* card spotlight */
document.querySelectorAll('.card').forEach(card => {
  card.addEventListener('mousemove', (e) => {
    const b = card.getBoundingClientRect();
    card.style.setProperty('--mx', (e.clientX - b.left) + 'px');
    card.style.setProperty('--my', (e.clientY - b.top) + 'px');
  });
});

/* particle network background */
const cv = document.getElementById('bg'), ctx = cv.getContext('2d');
let W, H, pts = [];
const mouse = { x: -999, y: -999 };
addEventListener('mousemove', (e) => { mouse.x = e.clientX; mouse.y = e.clientY; });

function resize() {
  W = cv.width = innerWidth; H = cv.height = innerHeight;
  const n = Math.min(90, Math.floor(W * H / 16000));
  pts = Array.from({ length: n }, () => ({
    x: Math.random() * W, y: Math.random() * H,
    vx: (Math.random() - .5) * .35, vy: (Math.random() - .5) * .35
  }));
}
addEventListener('resize', resize);
resize();

function draw() {
  ctx.clearRect(0, 0, W, H);
  pts.forEach((p, i) => {
    p.x += p.vx; p.y += p.vy;
    if (p.x < 0 || p.x > W) p.vx *= -1;
    if (p.y < 0 || p.y > H) p.vy *= -1;
    ctx.beginPath(); ctx.arc(p.x, p.y, 1.6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(25,211,255,.7)'; ctx.fill();
    for (let j = i + 1; j < pts.length; j++) {
      const q = pts[j], d = Math.hypot(p.x - q.x, p.y - q.y);
      if (d < 130) {
        ctx.strokeStyle = `rgba(45,123,255,${(1 - d / 130) * .35})`;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(q.x, q.y); ctx.stroke();
      }
    }
    const dm = Math.hypot(p.x - mouse.x, p.y - mouse.y);
    if (dm < 160) {
      ctx.strokeStyle = `rgba(255,180,84,${(1 - dm / 160) * .5})`;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(mouse.x, mouse.y); ctx.stroke();
    }
  });
  requestAnimationFrame(draw);
}
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) draw();

/* tool logos (auto) */
const D = n => `https://cdn.jsdelivr.net/gh/devicons/devicon/icons/${n}/${n}-original.svg`;
const ICONS = {
  'aws': D('amazonwebservices'), 'ecr': D('amazonwebservices'),
  'terraform': D('terraform'), 'kubernetes': D('kubernetes'), 'eks': D('kubernetes'),
  'docker': D('docker'), 'jenkins': D('jenkins'), 'argo cd': D('argocd'),
  'ansible': D('ansible'), 'linux': D('linux'), 'python': D('python'),
  'c++': D('cplusplus'), 'helm': D('helm'), 'git': D('git'), 'git & github': D('git'),
  'maven': D('maven'), 'gradle': D('gradle'), 'rhel': D('redhat'),
  'ubuntu': D('ubuntu'), 'bash': D('bash'),
  'trivy': 'https://cdn.simpleicons.org/trivy/1904DA'
};
document.querySelectorAll('.marquee .track span, .chips span, .node').forEach(el => {
  const url = ICONS[el.textContent.trim().toLowerCase()];
  if (!url) return;
  const img = new Image();
  img.src = url; img.alt = ''; img.className = 'ico';
  img.onerror = () => img.remove();
  el.prepend(img);
});
