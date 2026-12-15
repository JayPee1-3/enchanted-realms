import json, re, html, os, shutil
A = json.load(open('articles.json' if os.path.exists('articles.json') else '/home/claude/wa/articles.json'))
A['Aetherion'] = ('<h2>The Crystal Kingdom</h2><p>Crystal mountains, glowing valleys and great libraries. Aetherions value knowledge above almost everything, and they believe the crystals hold the memories of creation.</p>'
 '<h3>What people are saying</h3><p>The crystals are losing their light, the magical barriers are weakening, and people across the kingdom are having strange visions.</p>'
 '<h3>Cities and towns</h3><ul><li><strong>Crystalspire</strong> - the capital</li><li><strong>Moonshard City</strong>, <strong>Lumenreach</strong>, <strong>Dawnspire</strong> and <strong>Skyreach Haven</strong> - the great cities</li><li><strong>Starfall Keep</strong> and <strong>Azureglade</strong> - smaller settlements</li></ul>'
 '<h3>Famous places</h3><ul><li><strong>The Eternal Ruins</strong> - remains of an ancient civilisation that mastered crystal magic.</li><li><strong>The Celestial Sanctum</strong> - a sacred temple high among the crystal peaks.</li><li><strong>The Shattered Obelisk</strong> - a colossal broken crystal monument whose fragments hold ancient magical power.</li><li><strong>The Starfall Peaks</strong> - a magnificent mountain range filled with enormous glowing crystals.</li><li><strong>The Prism Sanctum</strong> - a mysterious formation believed to amplify magic.</li><li><strong>The Shimmering Falls</strong> - waterfalls flowing through crystal-lined cliffs.</li><li><strong>The Radiant Glade</strong> - an enchanted woodland around an ancient tree and luminous crystals.</li><li><strong>The Ethereal Fields</strong> - vast plains scattered with crystals and floating fragments of magical stone.</li></ul>'
 '<h3>Rivers and waters</h3><ul><li><strong>Lumen River</strong> - the main river, flowing from the northern mountains through the kingdom.</li><li><strong>Starlight Current</strong> - a silver-blue waterway carrying traces of ancient crystal energy.</li></ul>'
 "<h3>Who you'll meet there</h3><p>Human scholars and courtiers, High Elf crystal mages, Gnome crystal artificers, Aasimar born near the Celestial Sanctum, and Goliath miners from the Starfall Peaks. Common callings are sages, scribes, nobles, acolytes and artisans.</p>"
 "<p><em>What's written here is what most people believe - not always the truth.</em></p>")
KINGS = [('Aetherion','The Crystal Kingdom','#7fb7d9','✦'),("Drak'Morath",'The Dragonspire Realm','#c4512b','🜂'),('Elderglen','The Autumn Vale','#c9922c','❦'),('Glimmerwick','The Hidden Fairy Village','#c77dbb','✧'),('Mycoria','The Whispering Mushroom Wilds','#8a9a4b','❀'),('Nivareth','The Frostheart Dominion','#9fc6d6','❄'),('Thalassara','The Tidal Spire','#3f8f9a','≈'),('Vyrnath','The Shadowfen Dominion','#6f5a8a','☾')]
WORLD = ['Atlas of the Realms','Gods of the Realms','Peoples of the Realms','Languages and Calendar','Travel and Magic']
JOURNAL = ['Chronicle','People Met','Lore and Legends','Factions We Know','The Party']
ICON = {'Atlas of the Realms':'🧭','Gods of the Realms':'🕯','Peoples of the Realms':'👥','Languages and Calendar':'📜','Travel and Magic':'🗺','Chronicle':'📖','People Met':'🗝','Lore and Legends':'🐉','Factions We Know':'🛡','The Party':'⚔'}
def slug(t): return re.sub(r'[^a-z0-9]+','-',t.lower().replace("'",'')).strip('-')
pages = [k for k,*_ in KINGS] + WORLD + JOURNAL
KC = {k:(sub,c,i) for k,sub,c,i in KINGS}
def autolink(body, me):
    # link first plain-text mention of other page titles (not inside tags/headings already linked)
    for t in sorted(pages, key=len, reverse=True):
        if t == me or t in ('Chronicle','The Party'): continue
        pat = re.compile(r'(?<![\w/>-])(' + re.escape(html.escape(t, quote=True).replace('&#x27;',"&#x27;")) + '|' + re.escape(t) + r')(?![\w<])')
        out=[]; done=False; pos=0
        for m in re.finditer(r'<[^>]+>|[^<]+', body):
            seg=m.group(0)
            if not done and not seg.startswith('<'):
                # skip if inside a heading
                prev=body[:m.start()]
                in_h = prev.rfind('<h')>prev.rfind('</h') ; in_a = prev.rfind('<a ')>prev.rfind('</a>')
                if not in_h and not in_a:
                    seg2,n=pat.subn(lambda mm: f'<a class="xref" href="{slug(t)}.html">{mm.group(1)}</a>', seg, count=1)
                    if n: done=True; seg=seg2
            out.append(seg)
        body=''.join(out)
    return body
CSS = open('/home/claude/journal/style.css').read() if os.path.exists('/home/claude/journal/style.css') else ''
def nav(active):
    def item(t, icon, color=None):
        cls=' class="on"' if t==active else ''
        dot=f'<span class="dot" style="background:{color}"></span>' if color else f'<span class="ic">{icon}</span>'
        return f'<li><a href="{slug(t)}.html"{cls}>{dot}{html.escape(t)}</a></li>'
    s = '<div class="top"><a class="brand" href="index.html"><span class="sigil">❂</span><span>The Enchanted<br>Realms</span></a>'
    s += '<ul class="home"><li><a href="index.html"' + (' class="on"' if active is None else '') + '><span class="ic">🏰</span>Home</a></li></ul>'
    s += '<input id="q" type="search" placeholder="Search the journal..." autocomplete="off"><ul id="qr"></ul></div>'
    s += '<h4>Our Journal</h4><ul>' + ''.join(item(t,ICON[t]) for t in JOURNAL) + item('Share a Theory','🪶') + '</ul>'
    s += '<h4>The World</h4><ul>' + item(WORLD[0],ICON[WORLD[0]]) + item('Map of the Realms','📍') + ''.join(item(t,ICON[t]) for t in WORLD[1:]) + '</ul>'
    s += '<h4>The Kingdoms</h4><ul>' + ''.join(item(k,None,c) for k,_,c,_ in KINGS) + '</ul>'
    return s
def page(title, inner, active, sub='', color='#b8862f', crumb='', seal='', over='The Enchanted Realms'):
    return f'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{html.escape(title) if title=='The Enchanted Realms' else html.escape(title)+' · The Enchanted Realms'}</title><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@500;700&family=Cinzel+Decorative:wght@700&family=EB+Garamond:ital,wght@0,400;0,600;1,400&family=IM+Fell+English:ital@0;1&family=Noto+Sans+Runic&display=swap" rel="stylesheet">
<link rel="stylesheet" href="style.css"></head><body style="--accent:{color}">
<button id="menu" aria-label="Menu">☰</button><a id="hometab" href="index.html">🏰 Home</a>
<nav id="side">{nav(active)}</nav>
<main><div class="sheet"><img class="cn tl" src="art/corner.svg" alt=""><img class="cn tr" src="art/corner.svg" alt=""><img class="cn bl" src="art/corner.svg" alt=""><img class="cn br" src="art/corner.svg" alt="">
<img class="sig s1" src="art/sigil.svg" alt=""><img class="sig s2" src="art/sigil.svg" alt=""><div class="runes r1">ᚠᚢᚦ ᚨᚱᚲ<br>ᚷᚹ ᚺᚾ<br>ᛁᛃᛇ<br>ᛈᛉᛊ ᛏ</div><div class="runes r2">ᛒᛖᛗ<br>ᛚᛜ ᛞᛟ<br>ᚠᚱᛖ</div>
{crumb}<header class="ph">{f'<div class="seal" style="--c:{color}"><img src="art/sigil.svg" alt=""><span>{seal}</span></div>' if seal else ''}<p class="over">{html.escape(over)}</p><h1>{html.escape(title)}</h1>{f'<p class="sub">{html.escape(sub)}</p>' if sub else ''}<img class="quill" src="art/quill.svg" alt=""></header>
<article>{inner}</article>
<footer>The Enchanted Realms · a players' journal · only what the party knows</footer></div></main>
<script src="search.js"></script></body></html>'''
os.makedirs('site', exist_ok=True)
index=[]
for t in pages:
    body = autolink(A[t], t)
    if t in KC:
        sub,c,i = KC[t]; body = re.sub(r'^<h2>[^<]*</h2>','',body,1)
        crumb='<p class="crumb"><a href="atlas-of-the-realms.html">Atlas of the Realms</a> › Kingdom</p>'
        out = page(t, body, t, sub, c, '', i, 'A Kingdom of the Realms')
    else:
        out = page(t, body, t, over=("Our Journal" if t in JOURNAL else "The World"))
    open(f'site/{slug(t)}.html','w').write(out)
    index.append({'t':t,'u':slug(t)+'.html','x':re.sub(r'<[^>]+>',' ',html.unescape(A[t]))})
# Atlas tiles -> add kingdom grid to atlas
tiles = '<div class="tiles">' + ''.join(f'<a class="tile" href="{slug(k)}.html" style="--c:{c}"><span class="ti">{i}</span><b>{html.escape(k)}</b><small>{html.escape(s)}</small></a>' for k,s,c,i in KINGS) + '</div>'
home = ('<p class="lead">Eight kingdoms share the Enchanted Realms. This is the party\'s journal: everything here is what the characters know or have heard - and stories are what people believe, not always the truth.</p>'
 '<div class="panel"><h3>Last time...</h3><p>Nothing yet - the adventure begins at Session 0 (date TBC, January 2027). Characters start at level 2.</p><p><a class="btn" href="chronicle.html">Read the Chronicle →</a></p></div>'
 '<h2>The Kingdoms</h2>' + tiles +
 '<h2>The Journal</h2><div class="tiles small">' + ''.join(f'<a class="tile" href="{slug(t)}.html"><span class="ti">{ICON[t]}</span><b>{t}</b></a>' for t in JOURNAL+WORLD) + '<a class="tile" href="map-of-the-realms.html"><span class="ti">📍</span><b>Map of the Realms</b></a></div>')
open('site/index.html','w').write(page('The Enchanted Realms', home, None, "The Players' Journal", over='Being a true account of'))
KEY = open('web3forms_key.txt').read().strip() if os.path.exists('web3forms_key.txt') else 'YOUR_ACCESS_KEY'
form = f"""<p class="lead">Got a theory about something you've seen? A suggestion for the next session? Something you noticed that nobody else did? Write it here and it goes straight to the DM.</p>
<form id="theory" class="codex" action="https://api.web3forms.com/submit" method="POST">
<input type="hidden" name="access_key" value="{KEY}">
<input type="hidden" name="from_name" value="The Enchanted Realms - Players' Journal">
<input type="hidden" name="subject" id="subj" value="New message from the Players' Journal">
<input type="checkbox" name="botcheck" class="hp" tabindex="-1" autocomplete="off">
<label>Who is writing?<select name="player" id="player" required><option value="">Choose...</option><option>Justin A</option><option>Nicholas V</option><option>Ali G</option><option>James</option><option>Other</option></select></label>
<label>What is it?<select name="type" id="type" required><option>Theory</option><option>Suggestion</option><option>Question for the DM</option><option>Something we found</option></select></label>
<label>Your message<textarea name="message" rows="8" required placeholder="Write your theory, suggestion or question..."></textarea></label>
<button type="submit" class="btn">Seal and send to the DM</button>
<p id="sent" class="panel" hidden><b>Your message is on its way to the DM.</b> Only the DM can read it.</p>
</form>
<p><em>Only the DM receives these. They are not shown on this site.</em></p>
<script>
document.getElementById('theory').addEventListener('submit',async e=>{{e.preventDefault();const f=e.target,b=f.querySelector('button');
 document.getElementById('subj').value='New '+document.getElementById('type').value.toLowerCase()+' from '+document.getElementById('player').value+' - Enchanted Realms';
 b.disabled=true;b.textContent='Sending...';
 try{{const r=await fetch(f.action,{{method:'POST',body:new FormData(f)}});const j=await r.json();
  if(j.success){{f.querySelectorAll('label,button').forEach(x=>x.hidden=true);document.getElementById('sent').hidden=false}}
  else throw new Error(j.message)}}catch(err){{b.disabled=false;b.textContent='Seal and send to the DM';alert('Sorry, that did not send. Please try again, or message the DM on Discord.')}}}});
</script>"""
open('site/share-a-theory.html','w').write(page('Share a Theory', form, 'Share a Theory', 'A word in the DM\'s ear', over='Our Journal'))
# Map of the Realms: what it shows comes from map.json (image, visited kingdoms, routes)
MAP = json.load(open('map.json')) if os.path.exists('map.json') else {}
MAPDATA = json.dumps({'image': MAP.get('image',''), 'visited': MAP.get('visited',[]), 'routes': MAP.get('routes',[])}).replace('<','\\u003c')
MAPCSS = '''<style>
#mapwrap{position:relative;margin:10px 0 6px;border:1px solid rgba(90,61,34,.5);border-radius:3px;box-shadow:0 2px 10px rgba(60,35,10,.25);overflow:hidden}
#map{display:block;width:100%}
#ov{position:absolute;inset:0;pointer-events:none}#ov>*{pointer-events:auto}
.mpin{width:36px;height:36px;border-radius:50%;border:2px solid rgba(255,240,210,.85);background:radial-gradient(circle at 35% 30%,#fff6,transparent 55%),var(--c);color:#fff;font:700 16px "Cinzel",serif;text-shadow:0 1px 2px #0008;box-shadow:0 2px 5px #0007;cursor:pointer;padding:0}
#ov .mpin{position:absolute}
.mpin:focus-visible{outline:3px solid #e8c77a;outline-offset:2px}
.mnote{width:270px;box-sizing:border-box;padding:14px 16px 12px;background:linear-gradient(160deg,#fbf3de,#efdcb2);border:1px solid #8a6a3a;border-top:4px solid var(--c);border-radius:4px;color:#3a2210;font:15px/1.45 "EB Garamond",serif;color-scheme:light;text-align:left}
#ov .mnote{position:absolute;display:none;transform:rotate(var(--r,0deg));box-shadow:0 0 22px rgba(255,200,90,.8)}#ov .mnote.on{display:block}
.mnote p{margin:0 0 7px}
.mnote .nh{font:700 22px "Cinzel",serif;color:#3a2210;letter-spacing:.04em;margin:0}
.mnote .k{font:italic 15px "IM Fell English",serif;color:#6b4a26;margin-bottom:8px}
.mnote .say{border-left:3px solid var(--c);padding-left:8px;font-style:italic}
.mnote .say b{font-style:normal}
.mnote .st{font:600 12px "Cinzel",serif;letter-spacing:.06em;color:#6b4a26}
.mnote .st i{display:inline-block;width:9px;height:9px;border-radius:50%;border:1px solid #6b4a26;margin-right:6px;vertical-align:0}
.mnote.inked .st i{background:var(--c)}
.mnote a{font:600 13px "Cinzel",serif;color:#7a3b12}
.maphint{text-align:center;font-family:"IM Fell English",serif;color:var(--muted)}
</style>'''
mapinner = ('<p class="lead">The eight kingdoms as the party knows them. Hover over a seal, or tap it, to read what people say about that kingdom. '
 'As the party travels, the places they have been will be inked in and their road drawn across the map.</p>'
 + MAPCSS + '<div id="mapwrap"><canvas id="map" aria-label="Map of the Realms with a seal for each of the eight kingdoms"></canvas><div id="ov"></div></div>'
 '<p class="maphint">Click a seal to keep its note open. Click the map or press Escape to close it.</p>'
 '<script id="mapdata" type="application/json">' + MAPDATA + '</script><script src="map.js"></script>')
open('site/map-of-the-realms.html','w').write(page('Map of the Realms', mapinner, 'Map of the Realms', 'Where the party has been', over='The World'))
index.append({'t':'Map of the Realms','u':'map-of-the-realms.html','x':'Map of the Realms. The eight kingdoms as the party knows them, with the places they have visited and the roads they have travelled.'})
if isinstance(MAP.get('image'), str) and MAP['image'] and os.path.exists(MAP['image']):
    os.makedirs(os.path.dirname('site/'+MAP['image']), exist_ok=True); shutil.copy(MAP['image'], 'site/'+MAP['image'])
open('site/search-index.json','w').write(json.dumps(index))
for f in ('style.css','search.js','map.js'): shutil.copy(f, 'site/'+f)
shutil.copytree('art','site/art',dirs_exist_ok=True)
open('site/.nojekyll','w').write('')
print('pages', len(pages)+1)
