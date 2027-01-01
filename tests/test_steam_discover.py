import datetime as dt
import importlib.util
from pathlib import Path
import unittest
path=Path(__file__).resolve().parents[1]/"scripts/steam_discover.py"
spec=importlib.util.spec_from_file_location("steam_discover",path);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
def entry(title,date,uid,span="10pm – 2am"):
    data={"CATEGORY":"DETAILS","EVENT DATE":date,"ACTIVITY ADDRESS":"Queen's Park Savannah Port of Spain","ACTIVITY DESCRIPTION":title,"ACTIVITY DURATION":span,"NOTICE LINK":f'<a href="https://drive.google.com/file/d/{uid}/view">Notice</a>'}
    return '<table>'+''.join(f'<tr><td>{k}</td><td>{v}</td></tr>' for k,v in data.items())+'</table>'
class Discovery(unittest.TestCase):
    def test_new_and_rejected(self):
        html=entry("Soca Night","6th February 2027","aaa")+entry("Soca Broken","29th February 2027","bbb")+entry("Staff Fete","6th February 2027","ccc")+entry("Fete Yard Kings and Queens","6th February 2027","ddd")+entry("Soca Old","30th December 2026","eee")
        base=[{"id":"existing","title":"Fete Yard 2027","date":"2027-02-06","country":"Trinidad & Tobago"}]
        res=m.make_candidates(html,base,dt.datetime(2027,1,1,tzinfo=m.TT))
        self.assertEqual(len(res["candidates"]),1)
        x=res["candidates"][0]
        self.assertEqual(x["end"],"2027-02-07")
        self.assertEqual(x["endAt"],"2027-02-07T02:00:00-04:00")
        self.assertTrue(x["noticeOnly"]);self.assertNotIn("ticketUrl",x)
        self.assertEqual(len(res["review_or_skipped"]),4)
        self.assertTrue(any("Invalid" in e["reason"] for e in res["review_or_skipped"]))
        self.assertTrue(any("duplicate" in e["reason"] for e in res["review_or_skipped"]))
if __name__=="__main__":unittest.main()
