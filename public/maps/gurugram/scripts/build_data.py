import json, math
ACC = "2026-11-30"
SY_ACC = "2026-12-07"  # Square Yards pages re-read on this date
SOURCES = {
 "sy": {"name":"Square Yards, Property Rates in Gurgaon (asking prices; micromarket price, 1-yr change, rent)","url":"https://www.squareyards.com/property-rates-in-gurgaon","date":"Sep 2026 quarter","accessed":SY_ACC},
 "syc": {"name":"Square Yards, Central Gurgaon property rates (asking prices by locality; the page's trend table ends at Jun 2026 while its FAQ says Sep 2026)","url":"https://www.squareyards.com/property-rates/central-gurgaon","date":"Jun to Sep 2026","accessed":SY_ACC},
 "sy_gcr": {"name":"Square Yards, Golf Course Road property rates (asking prices by locality)","url":"https://www.squareyards.com/property-rates/golf-course-road","date":"Sep 2026 quarter","accessed":SY_ACC},
 "sy_gce": {"name":"Square Yards, Golf Course Extension property rates (asking prices by locality)","url":"https://www.squareyards.com/property-rates/golf-course-extension","date":"Sep 2026 quarter","accessed":SY_ACC},
 "sy_sr": {"name":"Square Yards, Sohna Road property rates (asking prices by locality)","url":"https://www.squareyards.com/property-rates/sohna-road","date":"Sep 2026 quarter","accessed":SY_ACC},
 "sy_de": {"name":"Square Yards, Dwarka Expressway property rates (asking prices by locality)","url":"https://www.squareyards.com/property-rates/dwarka-expressway","date":"Sep 2026 quarter","accessed":SY_ACC},
 "sy_ng": {"name":"Square Yards, New Gurgaon property rates (asking prices by locality)","url":"https://www.squareyards.com/property-rates/new-gurgaon","date":"Sep 2026 quarter","accessed":SY_ACC},
 "hc": {"name":"Housing.com, Property Rates in Gurgaon, Haryana 2026 (listing averages, pages 1-4)","url":"https://housing.com/price-trends/property-rates-for-buy-in-gurgaon_haryana-P1od1w26jrfqap1jl","date":"2026 (no exact date on page)","accessed":ACC},
 "gmda26": {"name":"The Tribune: GMDA list of waterlogging-vulnerable spots","url":"https://www.tribuneindia.com/news/haryana/waterlogging-hotspots-down-from-90-to-7-in-gurugram-claims-gmda/","date":"25 Jul 2026","accessed":ACC},
 "gmda26b": {"name":"The Tribune: Narsinghpur fixed, hotspots drop from 7 to 6 (GMDA)","url":"https://www.tribuneindia.com/news/gurugram/narsinghpur-beats-decade-long-waterlogging-gurugram-hotspots-drop-from-7-to-6/","date":"28 Jul 2026","accessed":ACC},
 "trib0711": {"name":"The Tribune: waterlogging at Gurugram hotspots, citing MCG and GMDA","url":"https://www.tribuneindia.com/news/haryana/illegal-construction-pg-boom-worsen-waterlogging-at-20-gurugram-hotspots/","date":"11 Jul 2026","accessed":ACC},
 "ians24": {"name":"The Tribune (IANS): heavy rain causes waterlogging in Gurugram","url":"https://www.tribuneindia.com/news/delhi/heavy-rain-causes-waterlogging-in-gurugram-traffic-disrupted","date":"11 Aug 2024","accessed":ACC},
 "metro": {"name":"Wikipedia: Gurgaon Metro (Rapid Metro station list) and Yellow Line (Delhi Metro)","url":"https://en.wikipedia.org/wiki/Yellow_Line_(Delhi_Metro)","date":"read Nov 2026","accessed":ACC},
}
# Square Yards micromarkets (Gurgaon page, "Top Micromarkets")
MM = {
 "Golf Course Road": (23550, 10.24, 47),
 "Golf Course Extension": (19300, 0.43, 38),
 "Sohna Road": (17250, 1.63, 31),
 "Southern Peripheral Road": (14750, -5.46, 32),
 "Central Gurgaon": (17250, -1.89, 31),
 "Sohna": (11150, 13.02, 25),
 "New Gurgaon": (12200, 1.34, 24),
 "Dwarka Expressway": (13600, -2.95, 27),
 "Manesar": (11150, -5.86, 42),
}
# Square Yards locality figures: name -> (price, yoy or None, rent or None, src)
SYL = {
 "Sector 14": (35800, 12.9, None, "syc"), "Sector 28": (24250, -8, None, "syc"),
 "Sushant Lok I": (22700, 35.7, None, "syc"), "Sector 31": (21850, -3.6, None, "syc"),
 "Sector 27": (21800, 4.9, None, "syc"), "Sector 30": (21500, -2.8, None, "syc"),
 "Sector 22": (21250, -1.1, None, "syc"), "Sector 24": (20750, 67.7, None, "syc"),
 "DLF Phase 2": (20700, 2.4, None, "syc"), "Sector 20": (18850, None, None, "syc"),
 "Ashok Vihar": (12350, -5.67, 27, "syc"), "Palam Vihar Ext.": (13900, -20.21, 26, "syc"),
 "Udyog Vihar": (16650, None, 20, "syc"), "Sector 1": (7200, None, 31, "syc"),
 "MG Road": (28500, None, None, "sy"), "Sector 26A": (20550, None, None, "sy"),
 "Sector 26": (19800, None, None, "sy"), "Sector 106": (16450, None, None, "sy"),
 "Sector 37": (13650, None, None, "sy"), "Sector 79A": (13050, None, None, "sy"),
 "Faridabad Road": (12800, None, None, "sy"), "Sector 38": (12000, None, None, "sy"),
 "Manesar": (11150, -5.86, 42, "sy"), "Sohna": (11150, 13.02, 25, "sy"),
}
# Housing.com: only localities listed once across pages 1-4 and whose average sits inside the listed range
HC = {"Sector 102":13399,"Sector 37D":11116,"Sector 79":11952,"Sector 85":12509,"Sector 106":14387,"Sector 111":14869,
 "Sector 76":11065,"Sector 93":9868,"Sector 90":10779,"Sector 86":11605,"Sector 105":13316,"Sector 7":14331,"Sector 3A":12744,
 "Sector 8":10561,"Sector 17":29697,"Sector 4":19655,"Sector 3":11069,"Sector 70":12850,"Sector 65":20155,"Sector 113":16557,
 "Sector 69":13829,"Sector 77":12118,"Sector 37C":9353,"Sector 107":9561,"Sector 88A":13494,"Sector 62":19351,"Sector 36A":18184,
 "Manesar":8618,"Sector 9":20929,"Sector 23A":29489,"Sector 10A":29779,"Sector 22":30312,"Sector 31":29791,"Jacobpura":17679,
 "Maruti Kunj":6011,"Sector 36":15273,"Sector 66":17806,"Sector 89A":11854,"Sector 61":17038,"Sector 59":21306,"Sector 91":12114,
 "Sector 68":12669,"Sector 11":19037,"Sector 14":18759,"Sector 5":17586,"Sector 13":6842,"Sector 6":11461,"Sector 39":34387,
 "Sector 78":10748,"Sector 72":13556,"Sector 82A":16074,"Sector 60":20567,"Sector 58":24869,"Bhondsi":7864,"Sector 10":23214,
 "Sector 15":26190}
HC_NOTE = {"Jacobpura":"listed as Jacombpura","Sector 15":"Housing.com row 'Sector 15 Part 1'"}
# Tiles placed first on the hex grid: the set that had an own price before the 7 Dec 2026 refresh.
# Kept fixed so the board layout does not move when coverage grows.
_PLACE_FIRST = set(SYL) | set(HC)
# Square Yards micromarket pages, "Top Localities" and "Price Comparison (By Localities)" tables, Sep 2026 quarter, read 7 Dec 2026.
# (price Rs/sq ft, 1-yr change % as printed, rent Rs/sq ft/month or None, source). A dated Square Yards figure takes precedence over Housing.com.
SYL.update({
 "Sector 76": (12250, -9.01, 33, "sy_ng"), "Sector 77": (11700, -4.39, 27, "sy_ng"), "Sector 79": (12350, -2.51, 23, "sy_ng"),
 "Sector 81": (13100, -5.46, 26, "sy_ng"), "Sector 80": (16150, -1.8, None, "sy_ng"), "Sector 78": (15700, 26.7, None, "sy_ng"),
 "Sector 85": (13950, 7.4, None, "sy_ng"), "Sector 89A": (12000, -1.5, None, "sy_ng"), "Sector 86": (11850, -2, None, "sy_ng"),
 "Sector 90": (11800, 5.4, None, "sy_ng"),
 "Sector 42": (40900, 50.2, None, "sy_gcr"), "Sector 54": (34250, -3.3, None, "sy_gcr"), "DLF Phase 5": (29300, 4.8, None, "sy_gcr"),
 "Sector 53": (27850, 5.9, None, "sy_gcr"), "DLF Phase 4": (20150, -6.3, None, "sy_gcr"), "Sector 43": (15250, -1.9, None, "sy_gcr"),
 "Sector 60": (19900, -1.36, 40, "sy_gce"), "Sector 61": (16150, -2.08, 35, "sy_gce"), "Sector 63": (20400, -5.42, 38, "sy_gce"),
 "Sector 65": (19800, -0.89, 44, "sy_gce"), "Sector 67": (15700, -1.13, 32, "sy_gce"), "Sector 59": (24700, 1.2, None, "sy_gce"),
 "Sector 58": (24250, 3.2, None, "sy_gce"), "Sector 62": (22200, 5.1, None, "sy_gce"), "Sector 66": (20300, 1.9, None, "sy_gce"),
 "Gwal Pahari": (17700, 24.6, None, "sy_gce"), "Sector 55": (17550, -0.1, None, "sy_gce"),
 "Sector 48": (20000, 2.4, None, "sy_sr"), "Sector 49": (17500, 7.2, None, "sy_sr"), "Sector 33": (15450, -0.4, None, "sy_sr"),
 "Sector 47": (15050, 0.2, None, "sy_sr"), "Bhondsi": (14650, 4.6, None, "sy_sr"), "Sector 68": (12700, -0.2, None, "sy_sr"),
 "Sector 37C": (8300, -2.22, 24, "sy_de"), "Sector 37D": (11250, -15.19, 26, "sy_de"), "Sector 82A": (16650, -0.51, 29, "sy_de"),
 "Sector 83": (11000, -15.84, 23, "sy_de"), "Sector 102": (12700, -3.36, 29, "sy_de"), "Sector 36A": (19950, 0.8, None, "sy_de"),
 "Sector 108": (17900, 3.3, None, "sy_de"), "Sector 111": (16900, 4.6, None, "sy_de"), "Sector 113": (15950, 1.3, None, "sy_de"),
 "Sector 112": (15150, -4.8, None, "sy_de"), "Sector 110": (14200, 0.3, None, "sy_de"),
})
# Rents printed on a micromarket page for localities whose price comes from another Square Yards page
RENT_EXTRA = {"Sector 26A": (40, "sy_gcr"), "Sector 38": (39, "sy_sr"), "Sector 37": (30, "sy_de")}
CC="Central Gurgaon"; GCR="Golf Course Road"; GCE="Golf Course Extension"; SR="Sohna Road"; SPR="Southern Peripheral Road"; NG="New Gurgaon"; DE="Dwarka Expressway"
# name, short label, lon, lat, corridor (None = no corridor fallback)
T = [
 ("Palam Vihar Ext.","PV Ext",77.025,28.527,CC),("Palam Vihar","Palam V",77.04,28.52,CC),("Sector 23A","23A",77.048,28.512,CC),
 ("Sector 23","23",77.055,28.506,CC),("Sector 22","22",77.062,28.512,CC),("Sector 21","21",77.068,28.518,CC),
 ("Ashok Vihar","Ashok V",77.035,28.494,CC),("Udyog Vihar","Udyog V",77.083,28.506,CC),("Sector 20","20",77.083,28.494,CC),
 ("Sector 18","18",77.07,28.49,CC),("Sector 1","1",77.012,28.495,CC),("Sector 3","3",77.008,28.485,CC),("Sector 3A","3A",77.018,28.488,CC),
 ("Sector 4","4",77.025,28.478,CC),("Sector 5","5",77.017,28.47,CC),("Sector 6","6",77.027,28.463,CC),("Sector 7","7",77.036,28.47,CC),
 ("Sector 8","8",77.012,28.458,CC),("Sector 9","9",77.003,28.466,CC),("Sector 10","10",76.996,28.455,CC),("Sector 10A","10A",77.004,28.447,CC),
 ("Sector 11","11",77.03,28.453,CC),("Sector 12","12",77.043,28.462,CC),("Sector 13","13",77.033,28.479,CC),("Sector 14","14",77.045,28.472,CC),
 ("Sector 15","15",77.05,28.464,CC),("Sector 17","17",77.055,28.48,CC),("Jacobpura","Jacobpura",77.022,28.457,CC),
 ("Laxman Vihar","Laxman V",77.018,28.45,None),("Kadipur","Kadipur",76.996,28.472,None),("Khandsa","Khandsa",77.012,28.439,None),
 ("Narsinghpur","Narsinghpur",77.018,28.43,None),("Sector 37","37",77.024,28.441,CC),
 ("Sector 24","24",77.087,28.503,CC),("DLF Cyber City","Cyber City",77.095,28.495,CC),("DLF Phase 3","DLF 3",77.1,28.503,CC),
 ("DLF Phase 2","DLF 2",77.09,28.484,CC),("MG Road","MG Rd",77.08,28.478,CC),("DLF Phase 1","DLF 1",77.103,28.476,CC),
 ("Sector 26A","26A",77.112,28.482,CC),("Sector 26","26",77.11,28.469,CC),("Sector 28","28",77.088,28.468,CC),
 ("Sector 29","29",77.068,28.468,CC),("Sector 27","27",77.098,28.461,CC),("DLF Phase 4","DLF 4",77.083,28.459,CC),
 ("Sector 30","30",77.065,28.455,CC),("Sector 31","31",77.052,28.452,CC),("Sector 40","40",77.06,28.447,CC),
 ("Sector 38","38",77.041,28.441,CC),("Sector 39","39",77.05,28.441,CC),("Sector 45","45",77.07,28.443,CC),("Sector 46","46",77.064,28.434,CC),
 ("Sushant Lok I","SL-I",77.078,28.451,CC),("Sector 43","43",77.093,28.452,GCR),("Sector 42","42",77.105,28.459,GCR),
 ("DLF Phase 5","DLF 5",77.11,28.448,GCR),("Sector 53","53",77.1,28.44,GCR),("Sector 54","54",77.112,28.436,GCR),
 ("Sector 52","52",77.077,28.436,GCR),("Sector 55","55",77.088,28.428,GCR),("Sector 56","56",77.101,28.423,GCR),
 ("Sector 33","33",77.035,28.428,SR),("Sector 47","47",77.05,28.428,SR),("Sector 48","48",77.042,28.418,SR),("Sector 51","51",77.066,28.426,SR),
 ("Sector 49","49",77.055,28.414,SR),("Sector 50","50",77.065,28.405,SR),("Sector 57","57",77.075,28.418,GCE),
 ("Sector 58","58",77.113,28.413,GCE),("Sector 59","59",77.102,28.406,GCE),("Sector 60","60",77.088,28.405,GCE),
 ("Sector 61","61",77.092,28.396,GCE),("Sector 62","62",77.107,28.396,GCE),("Sector 63","63",77.115,28.386,GCE),
 ("Sector 65","65",77.1,28.384,GCE),("Sector 66","66",77.085,28.383,GCE),("Sector 67","67",77.072,28.389,SPR),
 ("Sector 68","68",77.055,28.384,SPR),("Sector 69","69",77.043,28.39,SPR),("Sector 70","70",77.036,28.399,SPR),
 ("Sector 70A","70A",77.025,28.394,SPR),("Sector 71","71",77.047,28.402,SPR),("Sector 72","72",77.033,28.385,SPR),
 ("Sector 74","74",77.024,28.406,SPR),("Sector 75","75",77.016,28.412,SPR),("Sector 76","76",77.004,28.405,SPR),
 ("Bhondsi","Bhondsi",77.06,28.365,SR),("Maruti Kunj","M Kunj",77.045,28.36,SR),("Sohna","Sohna",77.065,28.335,None),
 ("Sector 77","77",76.994,28.395,NG),("Sector 78","78",76.984,28.386,NG),("Sector 79","79",76.995,28.381,NG),("Sector 79A","79A",77.006,28.38,NG),
 ("Sector 80","80",76.985,28.371,NG),("Sector 81","81",76.973,28.381,NG),("Sector 82","82",76.966,28.37,NG),("Sector 82A","82A",76.957,28.378,NG),
 ("Sector 83","83",76.968,28.391,NG),("Sector 84","84",76.957,28.399,NG),("Sector 85","85",76.968,28.408,NG),("Sector 86","86",76.958,28.415,NG),
 ("Sector 88A","88A",76.948,28.425,NG),("Sector 89A","89A",76.957,28.434,NG),("Sector 90","90",76.97,28.44,NG),("Sector 91","91",76.947,28.445,NG),
 ("Sector 93","93",76.975,28.452,NG),("Sector 95","95",76.984,28.443,NG),("Manesar","Manesar",76.93,28.36,None),
 ("Sector 37C","37C",77.0,28.436,DE),("Sector 37D","37D",77.01,28.426,DE),("Sector 99","99",76.988,28.46,DE),("Sector 99A","99A",76.996,28.428,DE),
 ("Sector 36","36",77.02,28.462,CC),("Sector 36A","36A",76.99,28.47,DE),("Sector 102","102",76.992,28.478,DE),("Sector 103","103",76.982,28.47,DE),
 ("Sector 104","104",77.003,28.485,DE),("Sector 105","105",76.99,28.488,DE),("Sector 106","106",77.002,28.495,DE),("Sector 107","107",76.985,28.496,DE),
 ("Sector 108","108",76.99,28.505,DE),("Sector 109","109",77.03,28.503,DE),("Sector 110","110",77.018,28.506,DE),("Sector 111","111",77.0,28.51,DE),
 ("Sector 112","112",77.01,28.517,DE),("Sector 113","113",77.022,28.522,DE),
 ("Faridabad Road","Fbd Rd",77.135,28.44,None),("Gwal Pahari","Gwal Pahari",77.142,28.423,None),
]
METRO = {"Sector 42":"Rapid Metro: Sector 42-43","Sector 43":"Rapid Metro: Sector 42-43","Sector 53":"Rapid Metro: Sector 53-54",
 "Sector 54":"Rapid Metro: Sector 53-54 and Sector 54 Chowk","Sector 55":"Rapid Metro: Sector 55-56","Sector 56":"Rapid Metro: Sector 55-56",
 "DLF Cyber City":"Rapid Metro: Cyber City","MG Road":"Yellow Line: MG Road"}
FLOOD = {}
for n in ["Sector 28","Laxman Vihar","Khandsa"]: FLOOD[n]=(3,"On GMDA's July 2026 list of waterlogging-vulnerable spots","gmda26")
FLOOD["Khandsa"]=(3,"Khandsa Chowk is on GMDA's July 2026 list of vulnerable spots","gmda26")
FLOOD["Sector 28"]=(3,"Sector 28 near Chakkarpur is on GMDA's July 2026 list of vulnerable spots","gmda26")
for n in ["DLF Phase 1","DLF Phase 2","DLF Phase 3","DLF Phase 4","DLF Phase 5","Sushant Lok I","Sector 14","Sector 17"]:
    FLOOD[n]=(2,"Named among the worst-affected areas in July 2026 rains (MCG and GMDA, via The Tribune)","trib0711")
for n in ["Sector 9","Kadipur"]: FLOOD[n]=(2,"Named as still flooding due to encroachments, July 2026 (MCG and GMDA, via The Tribune)","trib0711")
for s in [30,31,40,45,47,51,22,23,4,5,12,13,48,7,6,29,39,38]:
    n=f"Sector {s}"; FLOOD.setdefault(n,(1,"Waterlogging reported here in the August 2024 rains (IANS via The Tribune)","ians24"))
FLOOD.setdefault("Palam Vihar",(1,"Waterlogging reported here in the August 2024 rains (IANS via The Tribune)","ians24"))
FLOOD["Narsinghpur"]=(1,"Was on GMDA's 2026 list; GMDA said in late July 2026 the spot no longer floods","gmda26b")


# ---------- Circle (collector) rates, FY 2026-27 ----------
# Source: District Gurugram, "Final Collector Rate Year 2026-27" (one scanned PDF per tehsil), effective 1 Apr 2026.
# Read 7 Dec 2026. Figures typed in from the PDFs; nothing estimated. A sector with no named row gets no circle rate.
CR_ACC = "2026-12-07"
CRB = "https://cdn.s3waas.gov.in/s325b2822c2f5a3230abfadd476e8b04c9/uploads/2026/04/"
for k, tehsil, f in [("cr_ggn","Gurugram","17751283523419.pdf"),("cr_bsp","Badshahpur","17751285818785.pdf"),
                     ("cr_waz","Wazirabad","17751287171876.pdf"),("cr_soh","Sohna","17751287624654.pdf"),
                     ("cr_mns","Manesar","17751287893945.pdf"),("cr_kdp","Kadipur","17751288557102.pdf"),
                     ("cr_hrs","Harsaru","17751288812728.pdf")]:
    SOURCES[k] = {"name":f"District Gurugram, Final Collector Rates 2026-27, Tehsil {tehsil} (PDF)","url":CRB+f,
                  "date":"FY 2026-27, in force from 1 Apr 2026","accessed":CR_ACC}
SOURCES["cr_index"] = {"name":"District Gurugram: Final Collector Rate Year 2026-27 (list of tehsil PDFs)",
                       "url":"https://gurugram.gov.in/final-collector-rate-year-2026-27/","date":"page updated 2 Apr 2026","accessed":CR_ACC}

def S(*nums): return ["Sector "+str(n) for n in nums]
# Group housing (licensed colony flats), Rs per sq ft. (sectors named in the row, rate, source, row as printed)
CR_GH_ROWS = [
 (S(1,3,"3A",4,5,6,7,12,13,14,15,17,21,22,23,"23A",38,40,42,43), 11550, "cr_ggn", "Group housing licensed in Sec 1-7, 12-17, 21-23A, 38, 40, 42, 43"),
 (S(104,105,106,107,108,109,110,111,112,113), 7700, "cr_ggn", "Flats in group housing, Sec 104 to 115"),
 (S(15,27,28,30,31,39,40,42,43,45,46,50,51,52,53,54,55,56,57), 10780, "cr_waz", "Group housing in Sec 15, 27-57 (Wazirabad list)"),
 (S(58,59,60,61,62,63), 9900, "cr_waz", "Flats in licensed colonies, Sec 58 to 63A"),
 (S(33,38,47,48,49,50), 10000, "cr_bsp", "Group housing licensed colony, Sec 33, 38, 47-50"),
 (S(62,65,66,69,70,71,72,"70A"), 6950, "cr_bsp", "Group housing, Sec 62, 65, 66, 69-72, 70A"),
 (S(63,64,67,68,75,76,78), 6400, "cr_bsp", "Group housing, Sec 63, 63A, 64, 67, 67A, 68, 75, 76, 78"),
 (S(9,10,"10A",33,36,37), 7500, "cr_kdp", "Group housing licence colony, Sec 9-10A, 33-37A"),
 (S(71,73,74,75), 6000, "cr_kdp", "Group housing licence colony, Sec 71, 72A, 73, 74, 75, 75A"),
 (S(99,102,103,104,105,106,107,108,109,110), 6000, "cr_kdp", "Group housing licence colony, Sec 99 to 110"),
 (S("37C","37D"), 6500, "cr_kdp", "Group housing licence colony, Sec 37C, 37D"),
 (S("88A","89A",84,"36A",95,"99A",90,91,93), 7000, "cr_hrs", "Flats in group housing, Sec 84, 88-95, 99A, 36A"),
 (S(76,77,78,80,81,"82A",82,83,84,79,"79A",85,86), 7700, "cr_mns", "Group housing by private developers, Sec 76-87"),
 (S("36A"), 8500, "cr_mns", "Group housing by private developers, Sec 36A"),
 (S(90), 8300, "cr_mns", "Group housing by private developers, Sec 90"),
 (["Sohna"], 5500, "cr_soh", "Group housing licensed colony, Tehsil Sohna"),
]
# Residential plot, Rs per sq yd (context only: land, not a flat)
CR_PLOT = [
 ("Sector 1",58200,"cr_ggn"),("Sector 3",60900,"cr_ggn"),("Sector 3A",58200,"cr_ggn"),("Sector 4",79300,"cr_ggn"),("Sector 5",96300,"cr_ggn"),
 ("Sector 6",58200,"cr_ggn"),("Sector 7",86500,"cr_ggn"),("Sector 12",58200,"cr_ggn"),("Sector 14",111900,"cr_ggn"),("Sector 15",149600,"cr_ggn"),
 ("Sector 17",124600,"cr_ggn"),("Sector 21",83000,"cr_ggn"),("Sector 22",104600,"cr_ggn"),("Sector 23",100300,"cr_ggn"),("Sector 23A",100300,"cr_ggn"),
 ("Sector 27",92100,"cr_ggn"),("Sector 28",135000,"cr_ggn"),("Sector 38",74700,"cr_ggn"),("Sector 40",114300,"cr_ggn"),("Sector 42",116000,"cr_ggn"),("Sector 43",126500,"cr_ggn"),
 ("Palam Vihar",92000,"cr_ggn"),("Ashok Vihar",52600,"cr_ggn"),("Jacobpura",77600,"cr_ggn"),("Laxman Vihar",57100,"cr_ggn"),
 ("DLF Phase 1",198360,"cr_waz"),("DLF Phase 2",208800,"cr_waz"),("DLF Phase 3",179400,"cr_waz"),("DLF Phase 4",208800,"cr_waz"),("DLF Phase 5",252000,"cr_waz"),
 ("Sushant Lok I",163410,"cr_waz"),("Sector 15",149600,"cr_waz"),("Sector 27",135720,"cr_waz"),("Sector 28",116610,"cr_waz"),("Sector 30",135720,"cr_waz"),
 ("Sector 31",121400,"cr_waz"),("Sector 39",103200,"cr_waz"),("Sector 40",121680,"cr_waz"),("Sector 42",149760,"cr_waz"),("Sector 43",135720,"cr_waz"),
 ("Sector 45",107640,"cr_waz"),("Sector 46",120060,"cr_waz"),("Sector 47",115000,"cr_waz"),("Sector 50",112320,"cr_waz"),("Sector 52",107640,"cr_waz"),
 ("Sector 53",149760,"cr_waz"),("Sector 54",149760,"cr_waz"),("Sector 55",120060,"cr_waz"),("Sector 56",115000,"cr_waz"),("Sector 57",103200,"cr_waz"),
 ("Sector 58",93960,"cr_waz"),("Sector 58",113400,"cr_waz"),("Sector 59",93960,"cr_waz"),("Sector 60",113400,"cr_waz"),("Sector 62",81000,"cr_waz"),("Sector 63",93960,"cr_waz"),
 ("Gwal Pahari",34000,"cr_waz"),("Sector 10",82800,"cr_kdp"),("Sector 10A",82800,"cr_kdp"),("Kadipur",48300,"cr_kdp"),
 ("Sector 36A",83500,"cr_mns"),("Sector 76",86600,"cr_mns"),("Sohna",11000,"cr_soh"),
] + [(n,96000,"cr_ggn") for n in S(104,105,106,109,110,111,112,113)]

# hex snapping (pointy-top axial)
K = 1/0.0065; C = math.cos(math.radians(28.45))
def to_xy(lon,lat): return ((lon-77.03)*C*K, -(lat-28.44)*K)
def pix2hex(x,y):
    q=(math.sqrt(3)/3*x - y/3); r=(2/3*y)
    # cube round
    xx,zz=q,r; yy=-xx-zz
    rx,ry,rz=round(xx),round(yy),round(zz)
    dx,dy,dz=abs(rx-xx),abs(ry-yy),abs(rz-zz)
    if dx>dy and dx>dz: rx=-ry-rz
    elif dy>dz: ry=-rx-rz
    else: rz=-rx-ry
    return rx,rz
def hex2pix(q,r): return (math.sqrt(3)*(q+r/2), 1.5*r)
taken={}; out=[]
order=sorted(T,key=lambda t:(0 if t[0] in _PLACE_FIRST else 1))
for name,short,lon,lat,corr in order:
    x,y=to_xy(lon,lat); q,r=pix2hex(x,y)
    if (q,r) in taken:
        best=None
        for dq in range(-3,4):
            for dr in range(-3,4):
                c=(q+dq,r+dr)
                if c in taken: continue
                px,py=hex2pix(*c); d=(px-x)**2+(py-y)**2
                if best is None or d<best[0]: best=(d,c)
        q,r=best[1]
    taken[(q,r)]=name
    rec={"id":name.lower().replace(" ","-").replace(".",""),"name":name,"short":short,"hex":{"q":q,"r":r},"corridor":corr,
         "price":None,"price_src":None,"price_kind":None,"alt_prices":[],"chg1y":None,"chg_src":None,"chg_kind":None,
         "rent":None,"rent_src":None,"rent_kind":None,"school":None,"metro":METRO.get(name),"metro_src":"metro" if name in METRO else None,
         "commute_min":None,"flood":None,"flood_note":None,"flood_src":None}
    if name in SYL:
        p,y1,rt,src=SYL[name]; rec.update(price=p,price_src=src,price_kind="own")
        if y1 is not None: rec.update(chg1y=y1,chg_src=src,chg_kind="own")
        if rt is not None: rec.update(rent=rt,rent_src=src,rent_kind="own")
        if name in HC: rec["alt_prices"].append({"value":HC[name],"src":"hc","note":HC_NOTE.get(name,"")})
    elif name in HC:
        rec.update(price=HC[name],price_src="hc",price_kind="own",price_note=HC_NOTE.get(name,""))
    if name in RENT_EXTRA and rec["rent"] is None:
        rt,src=RENT_EXTRA[name]; rec.update(rent=rt,rent_src=src,rent_kind="own")
    if corr:
        mp,my,mr=MM[corr]
        if rec["price"] is None: rec.update(price=mp,price_src="sy",price_kind="corridor")
        else: rec["alt_prices"].append({"value":mp,"src":"sy","note":f"{corr} corridor average"})
        if rec["chg1y"] is None: rec.update(chg1y=my,chg_src="sy",chg_kind="corridor")
        if rec["rent"] is None: rec.update(rent=mr,rent_src="sy",rent_kind="corridor")
    if name in FLOOD:
        lv,note,src=FLOOD[name]; rec.update(flood=lv,flood_note=note,flood_src=src)
    else:
        rec.update(flood=0,flood_note="Not named in the waterlogging reports we reviewed. That is not proof it stays dry.",flood_src=None)
    out.append(rec)

# attach circle rates
_names = {r["name"] for r in out}
for names,_,_,_ in CR_GH_ROWS:
    names[:] = [n for n in names if n in _names]  # rows also name sectors this map has no tile for (e.g. 63A, 64)
for n,_,_ in CR_PLOT: assert n in _names, n
for rec in out:
    gh = [{"value":v,"src":src,"row":row} for names,v,src,row in CR_GH_ROWS if rec["name"] in names]
    plot = [{"value":v,"src":src} for n,v,src in CR_PLOT if n==rec["name"]]
    rec["circle_gh"] = gh; rec["circle_plot"] = plot
    if gh:
        top = max(gh, key=lambda g:g["value"])
        rec["circle"] = top["value"]; rec["circle_src"] = top["src"]
        if rec["price"] is not None:
            rec["premium_pct"] = round((rec["price"]/top["value"]-1)*100, 1)
            rec["premium_kind"] = rec["price_kind"]
        else: rec["premium_pct"] = None; rec["premium_kind"] = None
    else:
        rec["circle"] = None; rec["circle_src"] = None; rec["premium_pct"] = None; rec["premium_kind"] = None

data={"city":"Gurugram","generated":ACC,"sources":SOURCES,"micromarkets":{k:{"price":v[0],"chg1y":v[1],"rent":v[2]} for k,v in MM.items()},
 "unplaced_hotspots":["Jwala Mill Road","Sheetla Mata Road","Krishna Chowk"],"tiles":out}
print(len(out), "tiles; moved collisions handled")
OUT = __import__("pathlib").Path(__file__).resolve().parent.parent / "data" / "gurugram-data.json"
json.dump(data,open(OUT,"w"),ensure_ascii=False,indent=1)
import collections
print(collections.Counter(t["price_kind"] for t in out), collections.Counter(t["flood"] for t in out), sum(1 for t in out if t["metro"]))
qs=[t["hex"]["q"] for t in out]; rs=[t["hex"]["r"] for t in out]; print(min(qs),max(qs),min(rs),max(rs))
