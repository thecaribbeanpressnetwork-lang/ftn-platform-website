#!/usr/bin/env python3
"""Collect public EMA noise-notice facts for STEAM's reviewed discovery queue.

Read only the official public notice page, at most once per scheduled run.
No private data, notice PDF fetching, authenticated routes, or automatic permit/
ticket claims. Existing confirmed records take precedence; do not publish
candidate JSON until dates, event identity, public nature and duplicates have
been reviewed. The wider source registry is monitored separately via public
search/official pages (API-gated sources remain disabled).
"""
import argparse
import datetime as dt
import json
import re
import urllib.request
import urllib.robotparser
from html.parser import HTMLParser
from pathlib import Path
from zoneinfo import ZoneInfo
from difflib import SequenceMatcher

SOURCE = "https://www.ema.co.tt/noise-notices/"
ROBOTS = "https://www.ema.co.tt/robots.txt"
AGENT = "STEAM-Event-Discovery/1.0 (+https://ftnplatform.org/steam/)"
TT = ZoneInfo("America/Port_of_Spain")
MAX_BYTES = 2_000_000
class Rows(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.rows=[]; self.row=None; self.cell=None; self.links=[]
    def handle_starttag(self, tag, attrs):
        if tag=="tr": self.row=[];self.links=[]
        elif tag in {"th","td"} and self.row is not None: self.cell=[]
        elif tag=="a" and self.cell is not None: self.links.append(dict(attrs).get("href",""))
    def handle_data(self, txt):
        if self.cell is not None: self.cell.append(txt)
    def handle_endtag(self, tag):
        if tag in {"th","td"} and self.cell is not None:
            self.row.append(" ".join(" ".join(self.cell).split()));self.cell=None
        elif tag=="tr" and self.row is not None:
            self.rows.append((self.row,self.links));self.row=None

def notices(html):
    parser=Rows();parser.feed(html); record={}
    for row,links in parser.rows:
        if len(row)!=2: continue
        key,val=row
        if key=="CATEGORY": record={}
        elif key=="NOTICE LINK":
            record["NOTICE LINK"]=next((l for l in links if re.fullmatch(r"https://drive\.google\.com/file/d/[A-Za-z0-9_-]+/view(?:\?.*)?",l)),"")
            if {"EVENT DATE","ACTIVITY DESCRIPTION","ACTIVITY ADDRESS","ACTIVITY DURATION"}<=record.keys():
                yield record
            record={}
        else: record[key]=val

def event_date(value):
    value=re.sub(r"(\d)(st|nd|rd|th)\b",r"\1",value.strip(),flags=re.I)
    for fmt in ("%d %B %Y","%B %d %Y","%d %b %Y","%b %d %Y"):
        try:return dt.datetime.strptime(value,fmt).date()
        except ValueError:pass
    raise ValueError("Invalid or ambiguous calendar date")

def clock(value):
    m=re.fullmatch(r"(\d{1,2})(?::(\d\d))?\s*(am|pm)",value.strip(),re.I)
    if not m: raise ValueError("Unclear start/end")
    h,minute,ampm=int(m[1]),int(m[2] or 0),m[3].lower()
    if not 1<=h<=12 or minute>59: raise ValueError("Invalid time")
    return dt.time(h%12+(12 if ampm=="pm" else 0),minute)

def duration(value,date):
    p=re.split(r"\s*(?:–|—|-|\bto\b)\s*",value.strip(),maxsplit=1,flags=re.I)
    if len(p)!=2:raise ValueError("Unclear event duration")
    a,b=map(clock,p); start=dt.datetime.combine(date,a,TT);end=dt.datetime.combine(date,b,TT)
    if end<=start:end+=dt.timedelta(days=1)
    return start,end

def normalize(s):
    return re.sub(r"[^a-z0-9]+"," ",re.sub(r"\b20\d{2}\b","",s.lower())).strip()

def maybe_duplicate(title,date,existing):
    name=normalize(title)
    for e in existing:
        if e.get("country")!="Trinidad & Tobago":continue
        try:
            if abs((dt.date.fromisoformat(e["date"])-date).days)>1:continue
        except (ValueError,KeyError):continue
        other=normalize(e.get("title",""))
        # Strict exact/fuzzy matches or meaningful containment. Short generic
        # titles never become automatic matches or automatic insertions.
        if name==other or (len(name)>=7 and len(other)>=7 and (name in other or other in name or SequenceMatcher(None,name,other).ratio()>=.78)):
            return e["id"]
    return None

def classify(title):
    t=normalize(title)
    if re.search(r"\b(staff|inter department|private|family day|fund raiser|fundraiser|wedding|birthday|school party)\b",t):return None
    if "soca" in t:return "Soca"
    if "calypso" in t:return "Calypso"
    if "steelpan" in t or "panorama" in t:return "Steelpan"
    if "carnival" in t or "fete" in t or "jouvert" in t:return "Carnival"
    return None

CITY_NAMES=["Port of Spain","San Fernando","Point Fortin","Santa Cruz","Sangre Grande","Arima","Roxborough","Bacolet","Maraval","Mucurapo","Trincity","Avocat","Chaguaramas","Tobago","Siparia","St Ann’s"]
def make_candidates(html,existing,now):
    output=[];rejected=[];ids=set(e["id"] for e in existing)
    for n in notices(html):
        title=n["ACTIVITY DESCRIPTION"];loc=n["ACTIVITY ADDRESS"]; link=n["NOTICE LINK"]
        try:
            date=event_date(n["EVENT DATE"]);start,end=duration(n["ACTIVITY DURATION"],date)
            if not link:raise ValueError("No valid notice URL")
            if end<=now:raise ValueError("Past event")
            notice_id=link.split("/file/d/",1)[1].split("/",1)[0];uid="ema-notice-"+notice_id+"@ftnplatform.org"
            if uid in ids:raise ValueError("Already recorded")
            dupe=maybe_duplicate(title,date,existing+output)
            if dupe:raise ValueError("Possible duplicate: "+dupe)
            genre=classify(title)
            if not genre:raise ValueError("Requires manual review for public music relevance")
            if not title or not loc or len(title)>200 or len(loc)>300:raise ValueError("Ambiguous public event data")
            city=next((k for k in CITY_NAMES if k.lower() in loc.lower()),"Port of Spain" if re.search(r"\bpos\b",loc,re.I) else "")
            record={"id":uid,"title":title,"date":date.isoformat(),"end":end.date().isoformat(),"location":loc+", Trinidad & Tobago","city":city,"country":"Trinidad & Tobago","region":"tt","genre":genre,"genres":[genre],"timezone":"America/Port_of_Spain","endAt":end.isoformat(),"source":SOURCE,"noticeUrl":link.split("?")[0],"noticeOnly":True,"feed":"ema-notice","lineup":"","time":n["ACTIVITY DURATION"]+" AST (public notice)","desc":"Proposed public notice, not proof of a permit or confirmed event. Verify organizer.","status":"EMA public notice — proposed","formats":[],"priceStatus":"unknown","price":None,"currency":None,"priceNote":"No verified price or direct ticket seller.","mapKnown":True,"formatNote":"Performance format not independently confirmed.","sourceChecked":now.date().isoformat()}
            output.append(record);ids.add(uid)
        except ValueError as err:rejected.append({"title":title,"date":n["EVENT DATE"],"reason":str(err)})
    return {"source":SOURCE,"checked":now.isoformat(),"candidates":output,"review_or_skipped":rejected}

def read_public():
    def get(url):
        req=urllib.request.Request(url,headers={"User-Agent":AGENT})
        with urllib.request.urlopen(req,timeout=20) as response:
            if response.geturl()!=url:raise RuntimeError("Unexpected redirect; source requires review")
            data=response.read(MAX_BYTES+1)
            if len(data)>MAX_BYTES:raise RuntimeError("Source exceeded read limit")
            return data.decode("utf-8","replace")
    robot=urllib.robotparser.RobotFileParser();robot.parse(get(ROBOTS).splitlines())
    if not robot.can_fetch(AGENT,SOURCE):raise RuntimeError("Crawler access not allowed by robots")
    return get(SOURCE)

def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--existing",default="steam/events.json")
    p.add_argument("--html",help="Optional saved public HTML fixture; no network request")
    p.add_argument("--now",help="ISO test timestamp; production defaults to current AST")
    args=p.parse_args()
    now=dt.datetime.fromisoformat(args.now).astimezone(TT) if args.now else dt.datetime.now(TT)
    html=Path(args.html).read_text() if args.html else read_public()
    existing=json.loads(Path(args.existing).read_text())
    result=make_candidates(html,existing,now)
    print(json.dumps(result,ensure_ascii=False,indent=2))
if __name__=="__main__":main()
