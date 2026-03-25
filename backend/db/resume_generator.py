# Easier to seed resumes that we can just generate randomly from scratch
# MUST RUN
# pip install reportlab
# python db/resume_generator.py 

# could always remove a script to de-seed, but just delete the contents of the folder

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
SCRIPT_DIR = Path(__file__).resolve().parent
BACKEND_DIR = SCRIPT_DIR.parent
OUTPUT_DIR = BACKEND_DIR / "uploads" / "seed"

with open(SCRIPT_DIR / "job_titles.json") as f:
    titles = json.load(f)["job_titles"]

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

skills_pool = [
    "Python",
    "JavaScript",
    "TypeScript",
    "SQL",
    "Excel",
    "Git",
    "Docker",
    "Kubernetes",
    "Jira",
    "Agile",
    "Scrum",
    "CRM",
    "Tableau",
    "Power BI",
    "Figma",
    "Adobe Creative Suite",
    "Google Analytics",
    "REST APIs",
    "GraphQL",
    "AWS",
    "Azure",
    "CI/CD",
    "Budgeting",
    "Reporting",
    "Process Improvement",
    "Stakeholder Management",
    "Scheduling",
    "Documentation",
    "Troubleshooting",
    "Presentations",
    "Data Analysis",
    "Project Coordination",
    "Customer Service",
    "Negotiation",
    "Leadership",
    "SEO",
    "Copywriting",
    "Risk Assessment",
    "Quality Assurance",
    "Machine Learning",
    "R",
    "MATLAB",
    "SAP",
    "Salesforce",
    "Slack",
    "Confluence",
    "AutoCAD",
    "Networking",
    "Linux",
    "Public Speaking",
]

summary_templates = [
    "Results-driven {title} with 4+ years of experience improving workflows, supporting cross-functional teams, and delivering measurable business outcomes.",
    "Detail-oriented {title} known for strong communication, reliable execution, and turning ambiguous problems into clear, actionable plans.",
    "Adaptable {title} with a track record of balancing day-to-day operations with strategic initiatives in fast-paced environments.",
    "Motivated {title} with hands-on experience streamlining processes, managing competing priorities, and exceeding performance targets.",
    "Collaborative {title} who thrives in team-oriented settings and consistently delivers high-quality work under tight deadlines.",
    "Analytical {title} skilled at interpreting data, identifying trends, and translating insights into actionable recommendations.",
    "Proactive {title} with a passion for continuous improvement and a history of driving efficiency across departments.",
    "Resourceful {title} experienced in managing end-to-end projects while maintaining strong relationships with internal and external stakeholders.",
    "Dedicated {title} with a strong foundation in problem-solving, critical thinking, and delivering results in high-pressure environments.",
    "Versatile {title} comfortable wearing multiple hats and contributing across functions to meet organizational goals.",
    "Strategic {title} with expertise in planning, execution, and performance measurement across diverse business units.",
    "Customer-focused {title} with a proven ability to build trust, resolve issues, and improve satisfaction scores.",
    "Innovative {title} who brings creative solutions to complex challenges while keeping operational costs in check.",
    "Dependable {title} recognized for consistent follow-through, attention to detail, and a commitment to quality.",
    "Goal-oriented {title} with experience leading initiatives that improve productivity, reduce costs, and enhance team performance.",
    "Tech-savvy {title} who leverages modern tools and platforms to automate workflows and improve decision-making.",
    "Experienced {title} with a background in cross-functional collaboration, stakeholder engagement, and data-driven strategy.",
    "Self-motivated {title} with a strong work ethic and a demonstrated ability to learn quickly in new domains.",
]

achievement_templates = [
    "Improved {metric} by {pct}% through {initiative}.",
    "Led {initiative}, reducing {metric} by {pct}% within {timeframe}.",
    "Built and maintained {deliverable} used by {audience}, increasing {metric} by {pct}%.",
    "Coordinated {initiative} across {teams} teams to streamline {metric}.",
    "Created standardized {deliverable} that shortened {process} by {pct}%.",
    "Spearheaded {initiative} that boosted {metric} by {pct}% in {timeframe}.",
    "Designed {deliverable} for {audience}, cutting {process} time by {pct}%.",
    "Managed {initiative} with {teams} cross-functional teams, improving {metric} by {pct}%.",
    "Automated {process} using {deliverable}, saving {pct}% of manual effort within {timeframe}.",
    "Delivered {deliverable} ahead of schedule, resulting in a {pct}% gain in {metric}.",
    "Identified bottlenecks in {process} and implemented {initiative}, improving {metric} by {pct}%.",
    "Trained {audience} on {deliverable}, leading to a {pct}% improvement in {metric}.",
    "Partnered with {teams} departments to launch {initiative}, increasing {metric} by {pct}%.",
    "Overhauled {process} for {audience}, achieving a {pct}% reduction in {metric} within {timeframe}.",
    "Proposed and executed {initiative}, resulting in {pct}% higher {metric} across the organization.",
]

metrics = [
    "reporting accuracy",
    "response time",
    "conversion rate",
    "customer satisfaction",
    "project turnaround",
    "operational efficiency",
    "defect rate",
    "on-time delivery",
    "employee retention",
    "revenue growth",
    "cost per acquisition",
    "first-call resolution",
    "lead generation",
    "cycle time",
    "uptime",
    "throughput",
    "error rate",
    "engagement rate",
]

initiatives = [
    "automation efforts",
    "a revised intake process",
    "a new dashboard",
    "documentation updates",
    "training sessions",
    "a cross-team rollout",
    "workflow redesign",
    "data cleanup",
    "a vendor consolidation",
    "a platform migration",
    "a mentorship program",
    "a self-service portal",
    "a quarterly business review overhaul",
    "a compliance audit",
    "an onboarding revamp",
    "a cost-reduction initiative",
    "a customer feedback loop",
    "a pilot program",
]

deliverables = [
    "dashboards",
    "templates",
    "playbooks",
    "tracking systems",
    "knowledge bases",
    "status reports",
    "campaign assets",
    "test plans",
    "onboarding guides",
    "runbooks",
    "SOP documents",
    "executive summaries",
    "training materials",
    "risk registers",
    "forecasting models",
    "style guides",
    "API documentation",
    "project charters",
]

audiences = [
    "leadership",
    "sales teams",
    "operations staff",
    "customers",
    "stakeholders",
    "department managers",
    "engineering teams",
    "external partners",
    "new hires",
    "executive sponsors",
    "support agents",
    "regional offices",
    "product teams",
    "finance teams",
    "end users",
    "vendors",
]

processes = [
    "monthly close",
    "ticket triage",
    "content publishing",
    "candidate screening",
    "invoice processing",
    "QA review",
    "sprint planning",
    "vendor onboarding",
    "incident response",
    "budget approval",
    "performance reviews",
    "release deployment",
    "data reconciliation",
    "order fulfillment",
    "compliance reporting",
    "client intake",
]

timeframes = [
    "90 days",
    "one quarter",
    "six months",
    "a single release cycle",
    "two sprints",
    "three months",
]
teams_opts = [2, 3, 4, 5, 6, 7, 8, 10]

education = [
    "B.A. in Communications - University of Alberta",
    "B.Sc. in Computer Science - University of Calgary",
    "B.Comm. - University of British Columbia",
    "Diploma in Business Administration - SAIT",
    "B.Eng. - McMaster University",
    "B.A. in Psychology - University of Toronto",
    "Certificate in Digital Marketing - York University",
    "B.Sc. - Simon Fraser University",
    "B.A. in Economics - McGill University",
    "B.Sc. in Mathematics - University of Waterloo",
    "M.Sc. in Data Science - University of Ottawa",
    "Diploma in Accounting - BCIT",
    "B.A. in English - Dalhousie University",
    "B.Sc. in Electrical Engineering - University of Manitoba",
    "MBA - Queen's University",
    "Certificate in Project Management - University of Calgary",
    "B.A. in Political Science - University of Victoria",
    "Diploma in Web Development - NAIT",
    "B.Sc. in Biology - Western University",
    "M.Eng. - University of British Columbia",
    "B.A. in Sociology - Carleton University",
    "Certificate in UX Design - George Brown College",
    "B.Comm. in Finance - Ryerson University",
]

companies = [
    "NorthPeak Solutions",
    "Maple Ridge Group",
    "BlueStone Health",
    "Prairie Logistics",
    "BrightLeaf Media",
    "Summit Retail",
    "CivicWorks",
    "Aurora Tech",
    "Pinecrest Financial",
    "Westline Services",
    "Cascade Engineering",
    "Redwood Analytics",
    "Ironbridge Consulting",
    "Silverline Digital",
    "Harborview Partners",
    "Crestwood Industries",
    "Vertex Global",
    "Timberline Systems",
    "Clearpath Energy",
    "Stonewall Capital",
]

def make_resume(index):
    # create name title and email
    first = random.choice(first_names)
    last = random.choice(last_names)
    title = random.choice(titles)
    email = f"{first.lower()}.{last.lower()}{index}@example.com"

    # enlist content in th efollowing order
    story = [
        Paragraph(f"{first} {last}", name_style),
        Paragraph(f"{title} | {random.choice(cities)} | {email}", contact_style),
        Spacer(1, 0.08 * inch),
        Paragraph("PROFESSIONAL SUMMARY", section_style),
        Paragraph(random.choice(summary_templates).format(title=title), body_style),
        Paragraph("CORE SKILLS", section_style),
        Paragraph(" - ".join(random.sample(skills_pool, k=6)), body_style),
        Paragraph("EXPERIENCE", section_style),
    ]

    # make choices for sections
    for role_number in range(2):
        # title creation
        role = title if role_number == 0 else random.choice(titles)
        # date range
        years = f"{2022 - role_number * 3}-{2026 - role_number * 2}"
        # company name
        story.append(Paragraph(f"<b>{role}</b> - {random.choice(companies)} | {years}", body_style))

        for _ in range(3):
            # uses the lists above to generate a randomized achievement to enlist under the job
            achievement = random.choice(achievement_templates).format(
                metric=random.choice(metrics),
                pct=random.choice([12, 15, 18, 20, 22, 25, 30, 35, 40]),
                initiative=random.choice(initiatives),
                timeframe=random.choice(timeframes),
                deliverable=random.choice(deliverables),
                audience=random.choice(audiences),
                teams=random.choice(teams_opts),
                process=random.choice(processes),
            )
            story.append(Paragraph(f"- {achievement}", bullet_style))

    # add education section
    story.extend([
        Paragraph("EDUCATION", section_style),
        Paragraph(random.choice(education), body_style),
    ])

    # take path, set output name
    path = OUTPUT_DIR / f"resume_{index:03d}.pdf"
    # document content itself
    SimpleDocTemplate(
        str(path),
        pagesize=LETTER,
        leftMargin=0.55 * inch,
        rightMargin=0.55 * inch,
        topMargin=0.45 * inch,
        bottomMargin=0.4 * inch,
    ).build(story)

# main
def main():
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    for index in range(1, RESUME_COUNT + 1):
        make_resume(index)

if __name__ == "__main__":
    main()
