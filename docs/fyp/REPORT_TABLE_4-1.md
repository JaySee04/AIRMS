# Report — Chapter 4 Functional Requirements (Tables 4.1 to 4.3)

> **Purpose:** the single source for §4.1.1 of the FYP II report, the
> requirements slides of the viva deck, and the use case diagrams
> (`uc-diagrams/generate.js` reads Table 4.1 below). Edit here, then rebuild
> the report table, the slides and the diagrams from it.
>
> **How the requirements are presented** (JC, 2026-11-29): the FYP I table is
> the baseline, and every FYP I use case is shown with what happened to it.
> Wording stays as close to FYP I as the build allows. Activity tracking and the
> other removed features appear only as Removed rows. The Coach and Executive
> roles are kept out of Table 4.1 and listed separately as **Proposed** in
> Table 4.2, for Dr Hoo to advise whether they belong in the modules. The
> history of the earlier 73-use-case table is in `DESIGN_DECISIONS.md` §172.

**Five roles ship** in the system: Athlete, Medical Staff and Administrator in
Table 4.1, and Coach and Executive in Table 4.2. This table now lists **43**
use cases. Of the 36 FYP I use cases, 3 are kept, 16 changed, 3 merged and 14
removed; 24 are new.

## Legend

| Status | Meaning |
|---|---|
| Kept | Unchanged from FYP I |
| Changed | Still in the system, reworded; FYP I wording shown in italics |
| New | Added in FYP II |
| Merged | FYP I use case now part of another use case |
| Removed | FYP I use case no longer in the system |
| Proposed | Coach and Executive roles, listed separately in Table 4.2 |

## Table 4.1: Functional Requirements

Columns 1 to 5 are the FYP I table's columns. `FYP I` names the FYP I use case
the row continues, and `FYP I wording` is shown in italics under the
description in the report.

| Module | Use Case | Title | Description | User Role | FYP I | Status | FYP I wording |
|---|---|---|---|---|---|---|---|
| General Module | UC-1 | Create Account by Invitation | The administrator creates the account. The system emails the person a six-digit activation code, and they set their own password. There is no self-registration. The code expires after 24 hours. | Administrator (creates); Athlete, Medical Staff, Administrator (activate) | UC-1 | Changed | Register a new account using email and password |
| | UC-2 | Login Account | Login with email and password. The session locks after 30 minutes without activity. | Athlete, Medical Staff, Administrator | UC-2 | Changed | Login with credentials with session management via cookies |
| | UC-3 | Reset Password | Reset password via a six-digit code sent by email | Athlete, Medical Staff, Administrator | UC-3 | Changed | Reset password via email token link |
| | UC-4 | View User Profile | View personal profile details including sport, age and gender. These details are maintained by the administrator, not edited by the user. | Athlete, Medical Staff, Administrator | UC-4 | Changed | View and update personal profile details including sport, age, gender |
| | UC-5 | Role-Based Access Control | Restrict access to features and pages based on assigned user role | System | UC-5 | Kept | |
| | UC-6 | Change Password | Change one's own password from the profile page | Athlete, Medical Staff, Administrator | – | New | |
| | UC-7 | Manage Personnel | Activate or deactivate accounts, grant or revoke a medical staff member's access to athlete records, and invite an athlete on the roster to activate their account | Administrator | – | New | |
| | UC-8 | Set Notification Preferences | Opt out of individual kinds of system email. Each person is offered only the kinds their role receives. | Medical Staff, Administrator | – | New | |
| Activity Tracking & Logging Module (FYP I module, removed) | – | Log, View History, Edit, Delete and Summarize Activity | Removed with the whole module in July 2026. Athletes no longer log training sessions. | Athlete, System | UC-6 to UC-10 | Removed | Input, view, edit and delete activity entries, and compute total weekly activity load to feed the Dashboard module |
| Athlete Dashboard & Overall Risk Indicator (FYP I: Athlete Dashboard / Workload Module) | – | Calculate Workload | Removed. The ACWR needs logged sessions, which no longer exist. Risk now comes from the screening (UC-9). | System | UC-11 | Removed | Compute the acute (1-week) and chronic (4-week rolling average) activity load from logged entries to derive the ACWR |
| | – | Display Workload Data | Removed. There is no workload to display. | Athlete | UC-12 | Removed | Show the athlete their weekly activity totals and ACWR trend over time using charts |
| | UC-9 | Determine Risk Level | Compare the athlete's latest screening scores with their peer cohort and apply rule-based thresholds to classify current injury risk as No indicators flagged, Needs attention or Immediate assessment | System | UC-13 | Changed | Apply rule-based thresholds to the ACWR value to classify current injury risk as Low, Moderate, or High |
| | UC-10 | Display Risk Level | Show the current risk level to the athlete using a clear visual indicator with a brief explanation | Athlete (now also Medical Staff) | UC-14 | Kept | |
| | UC-11 | Generate Risk Alert | Display a prominent warning on the dashboard when the athlete's risk level is Needs attention or Immediate assessment | System | UC-15 | Changed | Display a prominent warning on the dashboard when the athlete's risk level is Moderate or High |
| | UC-12 | View Screening Results | View the latest HoloMotion results: the headline scores, the risk indicators against their thresholds, the 25-cell subitem table with left and right readings, and HoloMotion's own written summary | Athlete, Medical Staff | – | New | |
| | UC-13 | View Muscle Assessment Map | View front and back body figures with the muscles flagged by the screening shaded, or switch to the five body regions shaded by their range-of-motion and stability scores | Athlete, Medical Staff | – | New | |
| | UC-14 | View Training Focus | View suggested corrective exercises for the weakest regions, and the two-week training programme printed in the HoloMotion report | Athlete; Medical Staff (programme only) | – | New | |
| | UC-15 | View Screening History | Select an earlier screening and view the dashboard as it was then, with the change in each score since the previous screening | Athlete, Medical Staff | – | New | |
| | UC-16 | View Squad Summary | View the risk level of every athlete in the same sport, without any other athlete's clinical detail | Athlete | – | New | |
| Athlete Roster & Identity Management (FYP I: Injury & Recovery Logging Module) | UC-17 | Set Athlete Injury Status | Mark an athlete as injured, with a note, or as recovered. While injured, the athlete is left out of the cohort norms their peers are compared against. | Medical Staff, Administrator | UC-16 | Changed | Medical staff record an official injury against an athlete including body part, side, injury type, severity, and date |
| | – | Update Injury Status | Merged into UC-17 Set Athlete Injury Status, which also marks an athlete recovered | Medical Staff | UC-17 | Merged | Update the recovery status of a logged injury entry such as Recovering or Recovered |
| | – | View Athlete Injury Records | Merged into UC-37 View Athlete Profile Summary, which shows the current injury status. Injury records are no longer kept. | Medical Staff, Administrator | UC-18 | Merged | View all official injury records associated with a specific athlete |
| | – | Delete Injury Record | Removed. There are no injury records to delete. | Medical Staff, Administrator | UC-19 | Removed | Remove an official injury record |
| | – | Submit, Review and View Self-Reported Injury | Removed in August 2026, when the HoloMotion report became the only data source | Athlete, Medical Staff | UC-20 to UC-22 | Removed | Athlete submits a non-training injury report for medical staff to approve or reject, and views its status |
| | UC-18 | Register Athlete Record | Add an athlete to the roster, identified by IC number, when their first HoloMotion report is imported. Their name, sport and programme come from the ISN directory (UC-20). | Administrator | – | New | |
| | UC-19 | Update Athlete Events | Record which events within their sport an athlete competes in | Medical Staff | – | New | |
| | UC-20 | Look Up Athlete in ISN Directory | While importing a report, search ISN's athlete directory by name or IC number to identify the athlete it belongs to | Administrator | – | New | |
| Screening Data Ingestion (FYP I: Data Management Module) | UC-21 | Import Data | Upload one or more HoloMotion report PDFs containing screening data | Administrator | UC-23 | Changed | Upload an Excel file containing screening data with column validation before committing to the database (Medical Staff, Administrator) |
| | UC-22 | Validate Import Data | Show every value read from the report for checking, and the athlete it belongs to, before anything is saved. The same report imported twice is recorded once. | Administrator, System | UC-24 | Changed | System checks uploaded file for missing fields, incorrect formats, and duplicate records before committing |
| | – | View Import History | Merged into UC-34 View Activity Log, which records who imported which athlete and when | Administrator | UC-25 | Merged | View a log of past data imports including file name, date, number of records added, and any errors encountered |
| | – | Delete Import Record | Removed. Importing the same report again updates the record rather than adding a duplicate. | Administrator | UC-26 | Removed | Remove a previously imported dataset from the system |
| | UC-23 | Redact Athlete Name | Obscure the athlete's name on the report before any page image is sent to the vision model | System | – | New | |
| | UC-24 | Extract Screening Data | Read the scores, risk indicators, subitem table, muscle findings, summary and training programme from the report's text. Where the report has no text, read the page images with a vision model instead. | System | – | New | |
| Cohort Norms & Governance (FYP I: no FYP I equivalent) | UC-25 | Recompute Cohort Norms | After an import, recompute each cohort's average and spread and re-score every athlete | System | – | New | |
| | UC-26 | Manage Cohort Norms | Review and approve each cohort's norms, save the full set as a named version, restore an earlier version, and pin one version so new imports do not change it | Administrator | – | New | |
| | UC-27 | Tune Risk Settings | Adjust the minimum cohort size, the escalation rules and the alert and email behaviour | Administrator | – | New | |
| | UC-28 | Email Alerts and Reminders | Email medical staff when an imported athlete is flagged, and send the monthly summary (administrators) and the monthly rescreening reminder (administrators and medical staff) | System | – | New | |
| | UC-29 | Export Data Backup | Download a multi-sheet Excel copy of all system data, excluding passwords | Administrator | – | New | |
| Analytics & Reporting (FYP I: Admin Injury Analytics Dashboard Module) | UC-30 | View Screening Overview | Display a holistic summary of screening results across the system including coverage, risk level distribution, average scores, and the most frequently flagged muscles | Administrator | UC-27 | Changed | Display a holistic summary of all injury records across the system including total cases, injury type distribution, and body part breakdown |
| | UC-31 | Filter Screening Data | Filter the screening overview by sport, event, programme, gender and age group | Administrator | UC-28 | Changed | Filter the injury overview by sport, gender, age group, body part, injury type, and date range |
| | UC-32 | View Temporal Trends | Display screening results over time monthly, quarterly, and yearly to identify peak risk periods | Administrator | UC-29 | Changed | Display injury trends over time monthly, quarterly, and yearly to identify peak risk periods |
| | UC-33 | Generate PDF Report | Generate downloadable PDF reports: the institution-wide report based on currently applied filters (Administrator), a team report (also Medical Staff), and an individual athlete's report (also Medical Staff, and Athlete for their own) | Administrator, Medical Staff, Athlete | UC-30 | Changed | Generate a downloadable PDF report based on currently applied filters and displayed data (Administrator) |
| | UC-34 | View Activity Log | View the record of actions taken in the system (imports, overrides, norm and settings changes, account changes, report downloads, record views), with a PDF export | Administrator | – | New | |
| | UC-35 | View Programme Activity | View screening coverage, throughput, and which athletes are overdue or never screened, with a PDF report | Administrator | – | New | |
| Clinical & Squad Monitoring (FYP I: Medical Staff Dashboard Module) | UC-36 | Search Athlete | Look up a specific athlete by name or ID number to access their individual profile | Medical Staff | UC-31 | Kept | |
| | UC-37 | View Athlete Profile Summary | Display an individual athlete's personal details, sport, age, gender, injury status and current risk level, stated in words with the reasons it was given, in a single view | Medical Staff | UC-32 | Changed | Display an individual athlete's personal details, sport, age, gender, and physical information in a single view |
| | – | View Individual Injury History | Removed. No injury history is kept, only the current status. | Medical Staff | UC-33 | Removed | Display the full chronological injury history of a specific athlete including type, body part, severity, and recovery status |
| | UC-38 | View Individual Screening Trend | Display a chart showing how the selected athlete's screening scores have developed over time | Medical Staff | UC-34 | Changed | Display a chart showing how the selected athlete's injury patterns have developed over time |
| | UC-39 | View Sport-Level Context | Display screening results for the athlete's whole sport (risk level mix, most flagged muscles, who to see first) so medical staff can contextualize the athlete against their sport | Medical Staff | UC-35 | Changed | Display injury statistics for the athlete's sport alongside the individual view so medical staff can contextualize the athlete against their sport's general patterns |
| | – | View Workload History | Removed with Activity Tracking and the ACWR | Medical Staff | UC-36 | Removed | Display the logged activity and ACWR trend of a specific athlete from the medical staff's perspective |
| | UC-40 | Override Risk Level | Set an athlete's risk level manually after assessment, with a required note. The system's own level stays visible beside it. | Medical Staff | – | New | |
| | UC-41 | Record Clinical Response | Record what was done about a flagged athlete, choosing an outcome and adding an optional note | Medical Staff | – | New | |
| | UC-42 | Work the Triage List | View athletes ordered by who should be seen first, narrowed by sport, programme, gender or event; see who has changed since the last visit; and compare athletes side by side | Medical Staff | – | New | |
| | UC-43 | Maintain Personal Watchlist | Keep a private list of athletes to follow up | Medical Staff | – | New | |

## Table 4.2: Proposed Coach and Executive Requirements

| Role | Ref. | Title | Description | Related Use Cases |
|---|---|---|---|---|
| Coach | C-1 | Account Access | Activate an account by invitation, log in, reset and change the password, view the profile, and set email preferences | UC-1 to UC-4, UC-6, UC-8 |
| | C-2 | Assigned Sport | Be assigned one sport by the administrator, which limits the coach to that sport's athletes | UC-7 |
| | C-3 | View Squad Readiness | View every athlete in the coach's sport as Nothing flagged, Work with care or Hold back, with the squad's common weak areas, suggested training adjustments, and who is due for rescreening | – |
| | C-4 | View Athlete Screening | Open an athlete in the coach's sport to view their risk level, screening results, muscle assessment map, training focus and screening history | UC-10, UC-12 to UC-15 |
| | C-5 | Download Sport Reports | Download the team report and individual athlete reports for the coach's sport | UC-33 |
| | C-6 | Receive Sport Emails | Receive emails when an athlete in the coach's sport is flagged on import, when a clinician changes their risk level or injury status, and the monthly rescreening reminder for the sport | UC-28 |
| Executive | E-1 | Account Access | Activate an account by invitation, log in, reset and change the password, view the profile, and set email preferences | UC-1 to UC-4, UC-6, UC-8 |
| | E-2 | View Screening Analytics | View the screening overview, filter it, and view temporal trends, without changing any data | UC-30 to UC-32 |
| | E-3 | Download Reports | Download the institution-wide, team and individual athlete PDF reports | UC-33 |
| | E-4 | View Activity and Programme Records | View the Activity Log and Programme Activity, with their PDF exports | UC-34, UC-35 |
| | E-5 | Receive Monthly Summary | Receive the monthly summary email with the institution-wide report attached | UC-28 |

## Table 4.3: Summary

| Status | Use Cases |
|---|---|
| Kept | 3 |
| Changed | 16 |
| Merged | 3 |
| Removed | 14 |
| **FYP I total** | **36** |
| New | 24 |
| **FYP II total** (kept + changed + new) | **43** |
| Proposed: new use case for Coach (C-3, View Squad Readiness) | 1 |
| Proposed: existing use cases extended to Coach (5) and Executive (5) (not counted again) | 10 |
| **FYP II total if Coach and Executive are included** | **44** |
