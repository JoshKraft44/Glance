# Easier to seed resumes that we can just generate randomly from scratch

import json
from pathlib import Path
import random

# for centering the title section
from reportlab.lib.enums import TA_CENTER 
# for setting paper size
from reportlab.lib.pagesizes import LETTER
# for setting paragraph and text styles
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
# for setting margins
from reportlab.lib.units import inch
# for actually creating the document
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

# config for generator

RESUME_COUNT = 50
DB_DIR = Path(__file__).resolve().parent
OUTPUT_DIR = DB_DIR/"uploads"/"seed"

# pull names from seed.js and titles from job_titles.json
with open(DB_DIR / "job_titles.json") as f:
    titles = json.load(f)["job_titles"] # pull titles from existing bank

# defines sections of the resume
# straight from reportlab docs
styles = getSampleStyleSheet()
name_style = ParagraphStyle(
    "Name",
    parent=styles["Title"],
    fontName="Helvetica-Bold",
    fontSize=18,
    leading=20,
    alignment=TA_CENTER,
    spaceAfter=4,
)
contact_style = ParagraphStyle(
    "Contact",
    parent=styles["Normal"],
    fontName="Helvetica",
    fontSize=9,
    leading=11,
    alignment=TA_CENTER,
)
section_style = ParagraphStyle(
    "Section",
    parent=styles["Heading2"],
    fontName="Helvetica-Bold",
    fontSize=11,
    leading=12,
    spaceBefore=6,
    spaceAfter=3,
)
body_style = ParagraphStyle(
    "Body",
    parent=styles["Normal"],
    fontName="Helvetica",
    fontSize=8.6,
    leading=10.2,
    spaceAfter=1,
)
bullet_style = ParagraphStyle(
    "Bullet",
    parent=body_style,
    leftIndent=10,
    bulletIndent=0,
    spaceAfter=1,
)

first_names = [
    'Avery',
    'Alex',
    'Ashley',
    'Alison',
    'Amie',
    'Brandon',
    'Beth',
    'Charlie',
    'Cameron',
    'Camila',
    'Diana',
    'David',
    'Deonn',
    'Emily',
    'Erica',
    'Edgar',
    'Frank',
    'Francis',
    'Fred',
    'Gary',
    'Ginny',
    'Gordon',
    'Henry',
    'Helen',
    'Irene',
    'Iris',
    'Jessica',
    'Jamie',
    'Jennifer',
    'Joe',
    'Kelly',
    'Ken',
    'Leon',
    'Lily',
    'Liam',
    'Monica',
    'Michael',
    'Millie',
    'Nick',
    'Nicole',
    'Ollie',
    'Olivia',
    'Paige',
    'Peter',
    'Piper',
    'Quinton',
    'Quincy',
    'Ryan',
    'Rain',
    'Riley',
    'Robert',
    'Reagan',
    'Rose',
    'Samantha',
    'Sawyer',
    'Shane',
    'Sean',
    'Summer',
    'Tom',
    'Tim',
    'Ted',
    'Tiana',
    'Uma',
    'Victoria',
    'Valerie',
    'Violet',
    'Victor',
    'Wlad',
    'Wyatt',
    'Willow',
    'Xavier',
    'Yasmin',
    'Yusef',
    'Yara',
    'Zack',
    'Zoe',
    'Zara'
]

last_names = [
    'Adams',
    'Anderson',
    'Armstrong',
    'Baker',
    'Brown',
    'Campbell',
    'Carter',
    'Clark',
    'Davis',
    'Davids',
    'Dias',
    'Dubois',
    'Edwards',
    'Ellis',
    'Friedman',
    'Fischer',
    'Ford',
    'Green',
    'Gupta',
    'Gonzalez',
    'Garcia',
    'Hall',
    'Harris',
    'Howard',
    'Ivy',
    'Ivanov',
    'Jackson',
    'Johnson',
    'James',
    'Jones',
    'Kim',
    'Lee',
    'Lewis',
    'Lopez',
    'Martin',
    'Miller',
    'Moore',
    'Nguyen',
    "O'Connell",
    "O'Reilly",
    "O'Neil",
    'Owen',
    'Pace',
    'Patel',
    'Perez',
    'Pratt',
    'Quinn',
    'Ramirez',
    'Roberts',
    'Rodriguez',
    'Sanchez',
    'Schmidt',
    'Smith',
    'Sanders',
    'Stuart',
    'Thompson',
    'Thomas',
    'Taylor',
    'Underwood',
    'Valdez',
    'Villa',
    'Vance',
    'Walker',
    'Walsh',
    'Wang',
    'Wilson',
    'York',
    'Yu',
    'Zimmerman',
    'Zimmer',
    'Zeigler'
]

cities = [
    "Calgary, AB",
    "Toronto, ON",
    "Vancouver, BC",
    "Ottawa, ON",
    "Halifax, NS",
    "Edmonton, AB",
    "Montreal, QC",
    "Victoria, BC",
    "Winnipeg, MB",
    "Saskatoon, SK",
    "Regina, SK",
    "St. John's, NL",
    "New York, NY",
    "Dallas, TX",
    "San Francisco, CA",
    "London, UK",
    "Berlin, Germany",
    "Sydney, Australia",
    "Tokyo, Japan",
    "Dubai, UAE",
    "Singapore",
]


def main():
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    for index in range(1, RESUME_COUNT + 1):
        make_resume(index, random.choice(titles))

if __name__ == "__main__":
    main()
