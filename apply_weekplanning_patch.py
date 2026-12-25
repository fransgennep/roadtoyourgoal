from pathlib import Path
p=Path(__file__).resolve().parent
root=p
index=root/'index.html'
if not index.exists():
    raise SystemExit('Plaats dit script in de hoofdmap van RoadToYourGoal, naast index.html.')
s=index.read_text(encoding='utf-8')
marker='<!-- rtyg-week-polish-v1 -->'
if marker not in s:
    s=s.replace('</head>',marker+'<link rel="stylesheet" href="styles/week-polish.css?v=1"></head>',1)
    s=s.replace('</body>','<script src="src/week-polish.js?v=1"></script></body>',1)
    index.write_text(s,encoding='utf-8')
print('Weekplanning-aanpassingen gekoppeld.')
